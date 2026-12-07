import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ScanFace, ShieldCheck, XCircle } from 'lucide-react';
import { faceVerificationService, type FaceReviewItem } from '../../services/faceVerificationService';
import { CAPTURE_RETENTION_DAYS, FACE_MATCH_THRESHOLD } from '../../lib/face/config';

interface FaceReviewPanelProps {
  /** Change to force a reload (the queue's refresh button). */
  reloadKey: number;
  onCountChange?: (count: number) => void;
  onReviewed?: (message: string) => void;
}

/**
 * Admin tab: people whose automatic face check failed 3 times. Shows the kept
 * scan next to their main photo; approve or reject goes through the
 * review_face_verification RPC (admins can't write the status directly either).
 */
export const FaceReviewPanel: React.FC<FaceReviewPanelProps> = ({ reloadKey, onCountChange, onReviewed }) => {
  const [items, setItems] = useState<FaceReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<FaceReviewItem | null>(null);
  const [captureUrl, setCaptureUrl] = useState<string | null>(null);
  const [loadingCapture, setLoadingCapture] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const select = useCallback(async (item: FaceReviewItem | null) => {
    setSelected(item);
    setNote('');
    setError(null);
    setCaptureUrl(null);
    if (!item?.capturePath) return;
    setLoadingCapture(true);
    setCaptureUrl(await faceVerificationService.getCaptureUrl(item.capturePath));
    setLoadingCapture(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    faceVerificationService.getReviewQueue().then(queue => {
      if (cancelled) return;
      setItems(queue);
      onCountChange?.(queue.length);
      setLoading(false);
      select(queue[0] ?? null);
    });
    return () => {
      cancelled = true;
    };
    // onCountChange is a setter from the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, select]);

  const decide = async (decision: 'verified' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const res = await faceVerificationService.review(selected.userId, decision, note);
    setBusy(false);
    if (!res.success) {
      setError(res.error || 'Could not save the decision.');
      return;
    }
    const remaining = items.filter(i => i.userId !== selected.userId);
    setItems(remaining);
    onCountChange?.(remaining.length);
    onReviewed?.(
      decision === 'verified'
        ? `${selected.name} is now face verified.`
        : `${selected.name}'s scan was rejected. They can scan again.`
    );
    select(remaining[0] ?? null);
  };

  return (
    <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12">
      <div className="md:col-span-4 border-r border-[#E9EBE6] bg-white overflow-y-auto p-4 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#858C87] px-2 mb-2">
          Waiting for review ({items.length})
        </div>
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#858C87] flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#345348]" />
            <span>Loading face checks…</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center bg-[#F8F7F3] rounded-2xl border border-dashed border-[#E9EBE6] text-[#858C87] text-xs">
            <CheckCircle2 className="w-8 h-8 text-[#345348] mx-auto mb-2 opacity-50" />
            <span>Nothing to review.</span>
          </div>
        ) : (
          items.map(item => (
            <button
              key={item.userId}
              type="button"
              onClick={() => select(item)}
              className={`w-full text-left p-3 rounded-2xl transition border flex items-center gap-3 ${
                selected?.userId === item.userId ? 'bg-[#345348]/10 border-[#345348]' : 'bg-[#F8F7F3] border-transparent hover:bg-[#E9EBE6]'
              }`}
            >
              {item.profilePhotoUrl ? (
                <img src={item.profilePhotoUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#E9EBE6] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-bold text-xs text-[#1C221F] truncate">{item.name}</div>
                <div className="text-[11px] text-[#5A6560] truncate">
                  {item.submittedAt ? new Date(item.submittedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      <div className="md:col-span-8 bg-[#F8F7F3] overflow-y-auto p-6">
        {!selected ? (
          <div className="h-full flex items-center justify-center text-xs text-[#858C87]">Pick someone on the left.</div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E9EBE6]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348]">Face check · manual review</span>
              <h3 className="font-serif text-lg font-bold text-[#243B35]">{selected.name}</h3>
              <p className="text-xs text-[#858C87]">
                {selected.locality || 'Pune'}
                {selected.email ? ` · ${selected.email}` : ''}
              </p>
              <div className="flex flex-wrap gap-2 mt-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-[#F4F5F1] border border-[#E9EBE6]">
                  Last match distance:{' '}
                  <strong>{selected.matchDistance != null ? selected.matchDistance.toFixed(2) : 'n/a'}</strong> (pass ≤ {FACE_MATCH_THRESHOLD.toFixed(2)})
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    selected.livenessPassed ? 'bg-[#DCE7DC] border-[#345348]/20' : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  Liveness: <strong>{selected.livenessPassed ? 'passed' : 'not passed'}</strong>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F5F1] border border-[#E9EBE6]">{selected.attempts} attempts</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <figure className="bg-white p-3 rounded-2xl border border-[#E9EBE6] space-y-2">
                <figcaption className="text-xs font-bold flex items-center gap-1.5">
                  <ScanFace className="w-3.5 h-3.5 text-[#345348]" /> Live scan
                </figcaption>
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-black flex items-center justify-center">
                  {loadingCapture ? (
                    <Loader2 className="w-6 h-6 animate-spin text-[#DCE7DC]" />
                  ) : captureUrl ? (
                    <img src={captureUrl} alt="Live scan" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white/60 text-xs p-4 text-center">Scan not found (it may have been deleted).</span>
                  )}
                </div>
              </figure>
              <figure className="bg-white p-3 rounded-2xl border border-[#E9EBE6] space-y-2">
                <figcaption className="text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" /> Main profile photo
                </figcaption>
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#E9EBE6] flex items-center justify-center">
                  {selected.profilePhotoUrl ? (
                    <img src={selected.profilePhotoUrl} alt="Main profile" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs text-[#858C87]">No main photo</span>
                  )}
                </div>
              </figure>
            </div>
            {selected.referencePhotoUrl && selected.referencePhotoUrl !== selected.profilePhotoUrl && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2">
                Their main photo has changed since the scan. Reject so they scan against the new one.
              </p>
            )}

            <div className="bg-white p-4 rounded-2xl border border-[#E9EBE6] space-y-2">
              <label htmlFor="face-review-note" className="text-xs font-bold block">
                Note to the person (optional, shown if you reject)
              </label>
              <textarea
                id="face-review-note"
                rows={2}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="e.g. Your main photo is a group shot. Use a photo of just you and scan again."
                className="w-full px-3 py-2 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs focus:outline-none focus:border-[#345348]"
              />
              <p className="text-[11px] text-[#858C87]">
                The scan is deleted automatically {CAPTURE_RETENTION_DAYS} days after your decision.
              </p>
            </div>

            {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2">{error}</p>}

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => decide('rejected')}
                disabled={busy}
                className="px-5 py-2.5 rounded-2xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" /> Not the same person
              </button>
              <button
                type="button"
                onClick={() => decide('verified')}
                disabled={busy}
                className="px-6 py-2.5 rounded-2xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />}
                Same person, verify
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FaceReviewPanel;
