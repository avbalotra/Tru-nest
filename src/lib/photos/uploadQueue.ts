/**
 * Uploads a batch of photos with limited concurrency, then saves the whole
 * gallery with ONE database write. No React here, so it can be tested with a
 * mocked service.
 *
 * Why it exists: the old per-photo upload read the photo array from the
 * database, changed one slot and wrote it back, so parallel uploads overwrote
 * each other. Here every upload only returns a URL; the queue keeps its own
 * working copy of the gallery and writes it once when the batch settles.
 */
import { normalizePhotos, planSlots, unusedPaths, type SlotPlan } from './slots';

export type ItemStatus = 'waiting' | 'uploading' | 'done' | 'failed';

export interface QueueItem {
  id: string;
  slot: number;
  file: File;
  previewUrl: string;
  status: ItemStatus;
  url?: string;
  error?: string;
  /** False when retrying can't help (wrong type, too big). */
  retryable?: boolean;
  /** URL this upload replaces (clicking a filled slot). */
  replaces?: string;
}

export interface PhotoService {
  /** Compresses and uploads one file; resolves with its public URL. Throws with a user-facing message. */
  upload(file: File): Promise<string>;
  /** Saves all 6 slots in one write. Resolves false (or throws) on failure. */
  save(photos: string[]): Promise<boolean>;
  /** Best effort: deletes storage files no slot uses any more. */
  removeFiles?(paths: string[]): Promise<void>;
}

export interface SavedInfo {
  /** Slot 1 (the main photo) changed in this save. */
  mainChanged: boolean;
  /** Slot 1 was filled by this batch (it was empty before). */
  mainAdded: boolean;
  allFilled: boolean;
  added: number;
}

export interface QueueState {
  items: QueueItem[];
  /** Photos in this batch (for "Uploading 3 of 6…"). */
  total: number;
  finished: number;
  saving: boolean;
  saveError: string | null;
}

export interface QueueOptions {
  service: PhotoService;
  userId: string;
  /** Latest saved gallery from the parent. */
  getPhotos: () => string[];
  /** Gallery changed locally (each finished photo), so counts update live. */
  onPhotos: (photos: string[]) => void;
  /** The batch was written to the database. */
  onSaved: (photos: string[], info: SavedInfo) => void;
  concurrency?: number;
  createPreview?: (file: File) => string;
  revokePreview?: (url: string) => void;
}

let nextId = 0;

export class PhotoUploadQueue {
  private items: QueueItem[] = [];
  private working: string[] | null = null; // gallery while a batch is open
  private before: string[] | null = null; // gallery when the batch started
  private total = 0;
  private saving = false;
  private saveError: string | null = null;
  private active = 0;
  private listeners = new Set<() => void>();
  private snapshot: QueueState;
  private readonly concurrency: number;
  private readonly createPreview: (file: File) => string;
  private readonly revokePreview: (url: string) => void;

  constructor(private readonly opts: QueueOptions) {
    this.concurrency = Math.max(1, opts.concurrency ?? 3);
    this.createPreview = opts.createPreview ?? (f => URL.createObjectURL(f));
    this.revokePreview = opts.revokePreview ?? (u => URL.revokeObjectURL(u));
    this.snapshot = this.buildSnapshot();
  }

  // ---- subscription (useSyncExternalStore) -------------------------------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.snapshot;

  private buildSnapshot(): QueueState {
    const settled = this.items.filter(i => i.status === 'done' || i.status === 'failed').length;
    return {
      items: this.items.map(i => ({ ...i })),
      total: this.total,
      finished: settled,
      saving: this.saving,
      saveError: this.saveError,
    };
  }
  private emit() {
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach(fn => fn());
  }

  /** Uploads are running, a save is pending, or a save failed. Moves/deletes/Continue wait. */
  get busy(): boolean {
    return this.isRunning || this.saving || this.saveError !== null;
  }
  get isRunning(): boolean {
    return this.items.some(i => i.status === 'waiting' || i.status === 'uploading');
  }

  private gallery(): string[] {
    return this.working ?? normalizePhotos(this.opts.getPhotos());
  }
  private openBatch() {
    if (!this.working) {
      this.working = normalizePhotos(this.opts.getPhotos());
      this.before = [...this.working];
      this.total = this.items.length; // failed items left over from a previous batch
    }
  }

  // ---- adding photos -----------------------------------------------------
  /** Fills empty slots in order. Never replaces an existing photo. */
  addFiles(files: File[], startSlot?: number): SlotPlan {
    const plan = planSlots(this.gallery(), files.length, this.items.map(i => i.slot), startSlot);
    if (!plan.targets.length) return plan;
    this.openBatch();
    plan.targets.forEach((slot, n) => this.items.push(this.newItem(files[n], slot)));
    this.total += plan.targets.length;
    this.emit();
    this.pump();
    return plan;
  }

  /** Replaces the photo in one filled slot. */
  replace(slot: number, file: File): void {
    if (this.items.some(i => i.slot === slot)) return;
    this.openBatch();
    const item = this.newItem(file, slot);
    item.replaces = this.working![slot] || undefined;
    this.items.push(item);
    this.total += 1;
    this.emit();
    this.pump();
  }

  retry(id: string): void {
    const item = this.items.find(i => i.id === id);
    if (!item || item.status !== 'failed') return;
    this.openBatch();
    item.status = 'waiting';
    item.error = undefined;
    this.emit();
    this.pump();
  }

  /** Drops a failed photo and frees its slot. */
  remove(id: string): void {
    const item = this.items.find(i => i.id === id);
    if (!item || (item.status !== 'failed' && item.status !== 'waiting')) return;
    this.revokePreview(item.previewUrl);
    this.items = this.items.filter(i => i !== item);
    this.total = Math.max(0, this.total - 1);
    this.emit();
    this.maybeFinish();
  }

  retrySave(): void {
    if (!this.saveError || this.saving) return;
    void this.save();
  }

  /** Gives up on an unsaved batch: removes its photos from the gallery again. */
  discardUnsaved(): void {
    if (!this.saveError || !this.working || !this.before) return;
    const uploaded = this.items.filter(i => i.status === 'done').map(i => i.url!);
    const before = this.before;
    for (const item of this.items.filter(i => i.status === 'done')) this.revokePreview(item.previewUrl);
    this.items = this.items.filter(i => i.status !== 'done');
    this.working = null;
    this.before = null;
    this.saveError = null;
    this.total = this.items.length;
    this.opts.onPhotos(before);
    void this.opts.service.removeFiles?.(unusedPaths(uploaded, before, this.opts.userId)).catch(() => undefined);
    this.emit();
  }

  /** Revoke every preview (unmount). */
  dispose(): void {
    for (const item of this.items) this.revokePreview(item.previewUrl);
    this.items = [];
    this.listeners.clear();
  }

  // ---- running -----------------------------------------------------------
  private newItem(file: File, slot: number): QueueItem {
    return { id: `p${++nextId}`, slot, file, previewUrl: this.createPreview(file), status: 'waiting' };
  }

  private pump() {
    while (this.active < this.concurrency) {
      const item = this.items.find(i => i.status === 'waiting');
      if (!item) break;
      item.status = 'uploading';
      this.active++;
      this.emit();
      this.opts.service
        .upload(item.file)
        .then(url => {
          item.status = 'done';
          item.url = url;
          this.working![item.slot] = url;
          this.opts.onPhotos([...this.working!]);
        })
        .catch(err => {
          item.status = 'failed';
          item.error = err instanceof Error && err.message ? err.message : 'Upload failed. Check your connection and try again.';
          item.retryable = (err as { retryable?: boolean })?.retryable !== false;
        })
        .finally(() => {
          this.active--;
          this.emit();
          this.pump();
          this.maybeFinish();
        });
    }
  }

  private maybeFinish() {
    if (this.isRunning || this.active > 0 || this.saving || this.saveError) return;
    if (this.items.some(i => i.status === 'done')) {
      void this.save();
    } else if (this.working) {
      // Nothing uploaded (all failed or removed): close the batch without a write.
      this.working = null;
      this.before = null;
      this.total = this.items.length;
      this.emit();
    }
  }

  private async save() {
    const photos = [...this.working!];
    const before = this.before ?? photos;
    this.saving = true;
    this.saveError = null;
    this.emit();
    let ok = false;
    try {
      ok = await this.opts.service.save(photos);
    } catch {
      ok = false;
    }
    this.saving = false;
    if (!ok) {
      this.saveError = 'We couldn’t save your photos. Check your connection and try again.';
      this.emit();
      return;
    }
    const done = this.items.filter(i => i.status === 'done');
    const replaced = done.map(i => i.replaces).filter(Boolean) as string[];
    for (const item of done) this.revokePreview(item.previewUrl);
    this.items = this.items.filter(i => i.status !== 'done');
    this.working = null;
    this.before = null;
    this.total = this.items.length;
    this.emit();
    this.opts.onSaved(photos, {
      mainChanged: photos[0] !== before[0],
      mainAdded: !before[0] && Boolean(photos[0]),
      allFilled: photos.every(Boolean),
      added: done.length,
    });
    if (replaced.length && this.opts.service.removeFiles) {
      void this.opts.service.removeFiles(unusedPaths(replaced, photos, this.opts.userId)).catch(() => undefined);
    }
  }
}
