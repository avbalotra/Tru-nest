import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Receipt,
  Camera,
  Upload,
  Plus,
  Check,
  CheckCircle2,
  Trash2,
  Loader2,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Split,
  IndianRupee,
  Wallet,
  Printer,
  Calendar,
  X,
  UserCheck,
  Home,
  CheckSquare,
  Scale,
  FileText,
} from 'lucide-react';
import { LeaveLicenseGeneratorModal } from './monetization/LeaveLicenseGeneratorModal';
import {
  livingOsService,
  type DepositSnapshotRow,
  type LivingLedgerRow,
  type NetBalanceSummary,
} from '../services/livingOsService';
import type { SquadWithPartner } from '../services/squadService';
import { playSuccess, playTap } from '../utils/soundEngine';

const QUICK_ROOM_AREAS = [
  'Living Room',
  'Bedroom',
  'Kitchen',
  'Bathroom',
  'Appliances & Keys',
];

const EXPENSE_CATEGORIES = [
  'Rent',
  'Cook & Maid',
  'Wi-Fi',
  'Electricity',
  'Groceries',
];

export interface LivingOsWorkspaceProps {
  squad: SquadWithPartner;
  currentUserId: string;
  currentUserName: string;
  onRefreshSquad?: () => void;
  prefillRent?: number;
  initialTab?: 'deposit' | 'ledger';
}

export const LivingOsWorkspace: React.FC<LivingOsWorkspaceProps> = ({
  squad,
  currentUserId,
  currentUserName,
  onRefreshSquad,
  prefillRent,
  initialTab,
}) => {
  const [activeTab, setActiveTab] = useState<'deposit' | 'ledger'>(
    initialTab || (prefillRent ? 'ledger' : 'deposit')
  );

  // Partner ID and Name Resolution
  const partnerUser = squad.isCreator ? squad.partner : squad.creator;
  const partnerUserId = partnerUser?.id || (squad.creator_id === currentUserId ? squad.partner_id : squad.creator_id);
  const partnerName = partnerUser?.name ? partnerUser.name.split(' ')[0] : 'Partner';

  // -------------------------------------------------------------------------
  // 1. DEPOSIT SHIELD STATE
  // -------------------------------------------------------------------------
  const [snapshots, setSnapshots] = useState<DepositSnapshotRow[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);
  const [showAddSnapshot, setShowAddSnapshot] = useState(false);
  const [selectedArea, setSelectedArea] = useState<string>(QUICK_ROOM_AREAS[0]);
  const [conditionNote, setConditionNote] = useState('');
  const [snapshotFile, setSnapshotFile] = useState<File | null>(null);
  const [snapshotPreview, setSnapshotPreview] = useState<string | null>(null);
  const [uploadingSnapshot, setUploadingSnapshot] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // -------------------------------------------------------------------------
  // 2. SPLIT LEDGER STATE
  // -------------------------------------------------------------------------
  const [expenses, setExpenses] = useState<LivingLedgerRow[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [showAddExpense, setShowAddExpense] = useState(Boolean(prefillRent));
  const [expenseTitle, setExpenseTitle] = useState(prefillRent ? 'Monthly Rent' : '');
  const [expenseCategory, setExpenseCategory] = useState<string>('Rent');
  const [expenseAmount, setExpenseAmount] = useState<number | ''>(prefillRent || 1500);
  const [splitRatio, setSplitRatio] = useState<'50/50' | 'Full Owed'>('50/50');
  const [submittingExpense, setSubmittingExpense] = useState(false);
  const [settlingAll, setSettlingAll] = useState(false);
  const [isLeaveLicenseModalOpen, setIsLeaveLicenseModalOpen] = useState(false);

  // React to incoming prefillRent changes
  useEffect(() => {
    if (prefillRent) {
      setActiveTab('ledger');
      setShowAddExpense(true);
      setExpenseTitle('Monthly Rent');
      setExpenseCategory('Rent');
      setExpenseAmount(prefillRent);
    }
  }, [prefillRent]);

  // Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // -------------------------------------------------------------------------
  // DATA LOADERS & REALTIME SUBSCRIPTIONS
  // -------------------------------------------------------------------------
  const loadSnapshots = useCallback(async () => {
    if (!squad?.id) return;
    setLoadingSnapshots(true);
    try {
      const data = await livingOsService.getDepositSnapshots(squad.id);
      setSnapshots(data);
    } catch (err) {
      console.error('Error loading deposit snapshots:', err);
    } finally {
      setLoadingSnapshots(false);
    }
  }, [squad?.id]);

  const loadExpenses = useCallback(async () => {
    if (!squad?.id) return;
    setLoadingExpenses(true);
    try {
      const data = await livingOsService.getLedgerEntries(squad.id);
      setExpenses(data);
    } catch (err) {
      console.error('Error loading expenses:', err);
    } finally {
      setLoadingExpenses(false);
    }
  }, [squad?.id]);

  useEffect(() => {
    loadSnapshots();
    loadExpenses();

    // Setup Realtime Listeners for instant multi-user synchronization
    const unsubSnapshots = livingOsService.subscribeToSnapshots(squad.id, () => {
      loadSnapshots();
    });
    const unsubLedger = livingOsService.subscribeToLedger(squad.id, () => {
      loadExpenses();
    });

    return () => {
      unsubSnapshots();
      unsubLedger();
    };
  }, [loadSnapshots, loadExpenses, squad.id]);

  // -------------------------------------------------------------------------
  // ACTION HANDLERS: DEPOSIT SHIELD
  // -------------------------------------------------------------------------
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setSnapshotFile(file);
    setSnapshotPreview(URL.createObjectURL(file));
  };

  const handleAddSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshotFile) {
      showToast('Please capture or select a room condition photo.');
      return;
    }

    setUploadingSnapshot(true);
    try {
      const res = await livingOsService.uploadDepositSnapshot({
        squadId: squad.id,
        uploaderId: currentUserId,
        roomArea: selectedArea,
        file: snapshotFile,
        conditionNote: conditionNote.trim() || undefined,
      });

      if (res) {
        playSuccess();
        showToast(`Move-in condition for ${selectedArea} securely recorded!`);
        setShowAddSnapshot(false);
        setSnapshotFile(null);
        setSnapshotPreview(null);
        setConditionNote('');
        loadSnapshots();
      } else {
        showToast('Error recording deposit snapshot.');
      }
    } catch (err: any) {
      console.error('Error uploading snapshot:', err);
      showToast(err.message || 'Failed to upload photo.');
    } finally {
      setUploadingSnapshot(false);
    }
  };

  const handleDeleteSnapshot = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const ok = await livingOsService.deleteDepositSnapshot(id);
      if (ok) {
        playTap();
        showToast('Condition record deleted.');
        setSnapshots(prev => prev.filter(s => s.id !== id));
      }
    } catch (err) {
      console.error('Error deleting snapshot:', err);
    }
  };

  // -------------------------------------------------------------------------
  // ACTION HANDLERS: SPLIT LEDGER
  // -------------------------------------------------------------------------
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle.trim() || !expenseAmount || Number(expenseAmount) <= 0) {
      showToast('Please enter an expense title and valid amount.');
      return;
    }

    setSubmittingExpense(true);
    try {
      const res = await livingOsService.addLedgerEntry({
        squadId: squad.id,
        paidBy: currentUserId,
        title: expenseTitle.trim(),
        amount: Number(expenseAmount),
        category: expenseCategory,
        splitRatio,
      });

      if (res) {
        playSuccess();
        showToast(`Expense "${res.title}" recorded!`);
        setShowAddExpense(false);
        setExpenseTitle('');
        setExpenseAmount(1500);
        loadExpenses();
      } else {
        showToast('Error saving expense.');
      }
    } catch (err: any) {
      console.error('Error adding expense:', err);
      showToast(err.message || 'Failed to record expense.');
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleToggleSettled = async (id: string, currentSettled: boolean) => {
    try {
      const ok = await livingOsService.toggleLedgerSettled(id, !currentSettled);
      if (ok) {
        playSuccess();
        showToast(!currentSettled ? 'Marked as settled!' : 'Marked as pending.');
        loadExpenses();
      }
    } catch (err) {
      console.error('Error updating settled state:', err);
    }
  };

  const handleSettleAll = async () => {
    setSettlingAll(true);
    try {
      const ok = await livingOsService.settleAllLedgerEntries(squad.id);
      if (ok) {
        playSuccess();
        showToast('All household expenses marked as settled!');
        loadExpenses();
      }
    } catch (err) {
      console.error('Error settling all expenses:', err);
    } finally {
      setSettlingAll(false);
    }
  };

  // Compute live net balance summary
  const balanceSummary: NetBalanceSummary = livingOsService.calculateNetBalance(
    expenses,
    currentUserId,
    partnerUserId,
    partnerName
  );

  return (
    <div className="bg-white rounded-[28px] border border-[#252B28]/10 shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)] overflow-hidden my-8">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#14221E] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-minimal-lg flex items-center gap-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#DCE7DC]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & Segmented Tab Switcher */}
      <div className="p-6 sm:p-8 border-b border-[#252B28]/10 bg-gradient-to-b from-[#F8F7F3] to-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] text-xs font-bold border border-[#345348]/20 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#345348]" />
              <span>Tru-Nest Living OS · Active Flatmate Workspace</span>
            </div>
            <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#1C221F]">
              Shared Home Management
            </h2>
            <p className="text-xs sm:text-sm text-[#5A6560] mt-1">
              Co-living with <strong className="text-[#1C221F]">{partnerName}</strong>. Protect your move-in deposit and settle recurring flat costs.
            </p>
          </div>

          {/* Segmented Pill Switcher */}
          <div className="flex items-center bg-[#F8F7F3] p-1 rounded-2xl border border-[#252B28]/10 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                playTap();
                setActiveTab('deposit');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 active:scale-95 ${
                activeTab === 'deposit'
                  ? 'bg-[#345348] text-white shadow-minimal-xs'
                  : 'text-[#5A6560] hover:text-[#1C221F]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.65} />
              <span>Deposit Shield</span>
              {snapshots.length > 0 && (
                <span className={`text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded-full ${
                  activeTab === 'deposit' ? 'bg-white/20 text-[#DCE7DC]' : 'bg-[#252B28]/10 text-[#5A6560]'
                }`}>
                  {snapshots.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playTap();
                setActiveTab('ledger');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 active:scale-95 ${
                activeTab === 'ledger'
                  ? 'bg-[#345348] text-white shadow-minimal-xs'
                  : 'text-[#5A6560] hover:text-[#1C221F]'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" strokeWidth={1.65} />
              <span>Monthly Split Ledger</span>
              {balanceSummary.unsettledCount > 0 && (
                <span className={`text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded-full ${
                  activeTab === 'ledger' ? 'bg-white/20 text-[#DCE7DC]' : 'bg-[#252B28]/10 text-[#5A6560]'
                }`}>
                  {balanceSummary.unsettledCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Maharashtra Leave & License Legal Lock-In Banner */}
      <div className="p-4 sm:p-5 mx-6 sm:mx-8 mt-6 rounded-2xl bg-gradient-to-r from-[#DCE7DC]/70 via-white to-[#DCE7DC]/50 border border-[#345348]/20 shadow-minimal-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#14221E] text-white flex items-center justify-center shrink-0 shadow-minimal-xs">
            <Scale className="w-5 h-5 text-[#DCE7DC]" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-serif font-bold text-[#14221E]">
                Digital Maharashtra Leave & License Agreement
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#345348] text-[#DCE7DC]">
                Section 55
              </span>
            </div>
            <p className="text-xs text-[#5A6560] mt-0.5">
              Official legally structured lease agreement for {currentUserName} & {partnerName} with Pune Police Verification compliance.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            setIsLeaveLicenseModalOpen(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-minimal-xs transition active:scale-95 shrink-0"
        >
          <FileText className="w-4 h-4 text-[#DCE7DC]" />
          <span>Generate Official Agreement (₹1,199)</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: DAY-1 DEPOSIT SHIELD                                           */}
      {/* ===================================================================== */}
      {activeTab === 'deposit' && (
        <div className="p-6 sm:p-8 space-y-6">
          {/* Top Actions: Add Snapshot + Export Report */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#1C221F]">
                Move-In Condition Timeline
              </h3>
              <p className="text-xs text-[#5A6560] mt-0.5">
                Immutable, timestamped photo evidence prevents unfair deposit deductions at move-out.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {snapshots.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setExportModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8F7F3] border border-[#252B28]/15 text-xs font-bold text-[#1C221F] flex items-center gap-1.5 transition active:scale-95 shadow-minimal-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-[#345348]" />
                  <span>Export Handover Report</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowAddSnapshot(prev => !prev);
                }}
                className="px-4 py-2 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold flex items-center gap-1.5 transition active:scale-95 shadow-minimal-xs"
              >
                <Camera className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>{showAddSnapshot ? 'Close Capture' : 'Capture Room Photo'}</span>
              </button>
            </div>
          </div>

          {/* Capture Drawer / Form */}
          <AnimatePresence>
            {showAddSnapshot && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <form
                  onSubmit={handleAddSnapshot}
                  className="p-5 sm:p-6 bg-[#F8F7F3] rounded-3xl border border-[#252B28]/10 space-y-4 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-[#252B28]/10 pb-3">
                    <span className="font-serif font-bold text-sm text-[#1C221F]">
                      Record Move-In Area Condition
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddSnapshot(false)}
                      className="text-[#5A6560] hover:text-[#1C221F]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Room Area Selector Pills */}
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1.5">
                      Room Area
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_ROOM_AREAS.map(area => (
                        <button
                          key={area}
                          type="button"
                          onClick={() => {
                            playTap();
                            setSelectedArea(area);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 ${
                            selectedArea === area
                              ? 'bg-[#345348] text-white shadow-minimal-xs'
                              : 'bg-white border border-[#252B28]/10 text-[#5A6560] hover:border-[#345348]/40'
                          }`}
                        >
                          {area}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Condition Notes */}
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1.5">
                      Condition Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={conditionNote}
                      onChange={e => setConditionNote(e.target.value)}
                      placeholder="e.g. Minor hairline scratch on wardrobe door; AC remote working properly."
                      className="w-full p-2.5 bg-white border border-[#252B28]/10 rounded-xl text-[#1C221F] focus:outline-none focus:border-[#345348]"
                    />
                  </div>

                  {/* Photo Input & Preview */}
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1.5">
                      Condition Photo
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3 items-center">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full sm:w-auto px-4 py-2.5 bg-white border border-[#345348]/30 rounded-xl font-bold text-[#345348] hover:bg-[#DCE7DC]/30 flex items-center justify-center gap-2 transition active:scale-95 shadow-minimal-xs"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{snapshotFile ? 'Change Photo' : 'Upload or Snap Photo'}</span>
                      </button>

                      {snapshotPreview && (
                        <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#252B28]/10 shadow-sm shrink-0">
                          <img
                            src={snapshotPreview}
                            alt="Preview"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddSnapshot(false)}
                      className="px-4 py-2 rounded-xl text-[#5A6560] font-semibold hover:text-[#1C221F]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={uploadingSnapshot || !snapshotFile}
                      className="px-5 py-2.5 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white font-bold transition shadow-minimal-xs disabled:opacity-50 flex items-center gap-2 active:scale-95"
                    >
                      {uploadingSnapshot ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving to Cloud...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Save to Deposit Shield</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chronological Condition Grid */}
          {loadingSnapshots ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="aspect-[4/3] rounded-2xl shimmer-mask" />
              ))}
            </div>
          ) : snapshots.length === 0 ? (
            <div className="p-8 sm:p-12 text-center bg-[#F8F7F3] rounded-3xl border border-[#252B28]/10 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center mx-auto">
                <Camera className="w-6 h-6 stroke-[1.65]" />
              </div>
              <h4 className="font-serif font-bold text-lg text-[#1C221F]">
                No Move-In Photos Recorded Yet
              </h4>
              <p className="text-xs text-[#5A6560] max-w-md mx-auto">
                Capture the initial condition of the living room, kitchen, and bedrooms during week 1. Both you and {partnerName} can access these records for full security deposit refund at lease end.
              </p>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowAddSnapshot(true);
                }}
                className="mt-2 px-4 py-2 rounded-xl bg-[#345348] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-minimal-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Room Photo</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {snapshots.map(item => (
                <div
                  key={item.id}
                  className="group bg-[#F8F7F3] rounded-2xl overflow-hidden border border-[#252B28]/10 hover:border-[#345348]/30 transition shadow-minimal-xs flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/3] bg-black/5 overflow-hidden">
                    <img
                      src={item.photo_url}
                      alt={item.room_area}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#14221E]/90 text-white text-[10px] font-bold shadow-sm">
                      {item.room_area}
                    </div>
                    {item.uploader_id === currentUserId && (
                      <button
                        type="button"
                        onClick={e => handleDeleteSnapshot(item.id, e)}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 text-rose-600 opacity-0 group-hover:opacity-100 transition shadow-sm hover:bg-rose-50"
                        title="Delete snapshot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-[#1C221F] line-clamp-2">
                      {item.condition_note || 'Standard move-in condition noted.'}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-[#5A6560] pt-1 border-t border-[#252B28]/10">
                      <span>{item.uploader_id === currentUserId ? 'Logged by You' : `Logged by ${partnerName}`}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.captured_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: MONTHLY SPLIT LEDGER                                           */}
      {/* ===================================================================== */}
      {activeTab === 'ledger' && (
        <div className="p-6 sm:p-8 space-y-6">
          {/* Top Live Net Balance Banner */}
          <div className="bg-[#14221E] text-white rounded-3xl p-6 sm:p-8 shadow-minimal-md flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#DCE7DC] flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-[#DCE7DC]" />
                <span>Live Settlement Summary</span>
              </span>
              <h3 className="font-serif font-bold text-2xl sm:text-3xl text-[#F8F7F3] tabular-nums">
                {balanceSummary.summaryText}
              </h3>
              <p className="text-xs text-[#F8F7F3]/70">
                Total shared expenses logged: <strong className="text-white font-mono">₹{balanceSummary.totalSpend.toLocaleString('en-IN')}</strong> · Unsettled items: <strong className="text-white font-mono">{balanceSummary.unsettledCount}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {balanceSummary.unsettledCount > 0 && (
                <button
                  type="button"
                  onClick={handleSettleAll}
                  disabled={settlingAll}
                  className="px-5 py-2.5 rounded-full bg-[#DCE7DC] hover:bg-[#cde0cd] text-[#14221E] text-xs font-bold transition shadow-minimal-xs active:scale-95 flex items-center gap-1.5"
                >
                  {settlingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckSquare className="w-3.5 h-3.5" />}
                  <span>Settle All ({balanceSummary.unsettledCount})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowAddExpense(prev => !prev);
                }}
                className="px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold transition active:scale-95 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Expense</span>
              </button>
            </div>
          </div>

          {/* Quick-Add Expense Bar / Modal Drawer */}
          <AnimatePresence>
            {showAddExpense && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <form
                  onSubmit={handleAddExpense}
                  className="p-5 sm:p-6 bg-[#F8F7F3] rounded-3xl border border-[#252B28]/10 space-y-4 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-[#252B28]/10 pb-3">
                    <span className="font-serif font-bold text-sm text-[#1C221F]">
                      Record Shared Household Expense
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddExpense(false)}
                      className="text-[#5A6560] hover:text-[#1C221F]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Category Pills */}
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1.5">
                      Category
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {EXPENSE_CATEGORIES.map(cat => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            playTap();
                            setExpenseCategory(cat);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 ${
                            expenseCategory === cat
                              ? 'bg-[#345348] text-white shadow-minimal-xs'
                              : 'bg-white border border-[#252B28]/10 text-[#5A6560] hover:border-[#345348]/40'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Description & Amount */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#1C221F] mb-1">
                        Expense Description
                      </label>
                      <input
                        type="text"
                        required
                        value={expenseTitle}
                        onChange={e => setExpenseTitle(e.target.value)}
                        placeholder="e.g. WiFi Bill (Airtel Xstream), Electricity MSEDCL"
                        className="w-full p-2.5 bg-white border border-[#252B28]/10 rounded-xl text-[#1C221F] focus:outline-none focus:border-[#345348]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#1C221F] mb-1">
                        Total Amount Paid (₹)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        step={10}
                        value={expenseAmount}
                        onChange={e => setExpenseAmount(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full p-2.5 bg-white border border-[#252B28]/10 rounded-xl text-[#1C221F] tabular-nums focus:outline-none focus:border-[#345348]"
                      />
                    </div>
                  </div>

                  {/* Split Ratio Selector */}
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-[#1C221F]">Split Ratio:</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="splitRatio"
                        checked={splitRatio === '50/50'}
                        onChange={() => setSplitRatio('50/50')}
                        className="text-[#345348] focus:ring-[#345348]"
                      />
                      <span>Equal 50/50 Split</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="splitRatio"
                        checked={splitRatio === 'Full Owed'}
                        onChange={() => setSplitRatio('Full Owed')}
                        className="text-[#345348] focus:ring-[#345348]"
                      />
                      <span>100% Owed by Partner</span>
                    </label>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddExpense(false)}
                      className="px-4 py-2 rounded-xl text-[#5A6560] font-semibold hover:text-[#1C221F]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingExpense}
                      className="px-5 py-2.5 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white font-bold transition shadow-minimal-xs disabled:opacity-50 flex items-center gap-2 active:scale-95"
                    >
                      {submittingExpense ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Save to Ledger</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Itemized Expense Feed */}
          {loadingExpenses ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 rounded-2xl shimmer-mask" />
              ))}
            </div>
          ) : expenses.length === 0 ? (
            <div className="p-8 sm:p-12 text-center bg-[#F8F7F3] rounded-3xl border border-[#252B28]/10 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center mx-auto">
                <Wallet className="w-6 h-6 stroke-[1.65]" />
              </div>
              <h4 className="font-serif font-bold text-lg text-[#1C221F]">
                No Household Expenses Logged Yet
              </h4>
              <p className="text-xs text-[#5A6560] max-w-md mx-auto">
                Log WiFi dues, maid & cook wages, society maintenance, and grocery bills here to automatically calculate who owes what each month.
              </p>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowAddExpense(true);
                }}
                className="mt-2 px-4 py-2 rounded-xl bg-[#345348] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-minimal-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log First Expense</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {expenses.map(item => {
                const isPaidByMe = item.paid_by === currentUserId;
                const halfShare = Math.round(Number(item.amount) / 2);

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      item.settled
                        ? 'bg-[#F8F7F3]/60 border-[#252B28]/5 opacity-75'
                        : 'bg-white border-[#252B28]/10 hover:border-[#345348]/30 shadow-minimal-xs'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center shrink-0">
                        <Receipt className="w-5 h-5 stroke-[1.65]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-sm text-[#1C221F]">
                            {item.title}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F8F7F3] border border-[#252B28]/10 text-[#5A6560]">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A6560] mt-0.5">
                          Paid by <strong className="text-[#1C221F]">{isPaidByMe ? 'You' : partnerName}</strong> ·{' '}
                          {new Date(item.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="text-right">
                        <span className="font-bold text-sm text-[#1C221F] tabular-nums block">
                          ₹{Number(item.amount).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-[#5A6560] tabular-nums">
                          {isPaidByMe ? `+₹${halfShare} owed` : `-₹${halfShare} share`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleSettled(item.id, item.settled)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 ${
                          item.settled
                            ? 'bg-[#DCE7DC] text-[#345348] border border-[#345348]/20'
                            : 'bg-[#F8F7F3] text-[#5A6560] hover:bg-[#EFECE6] border border-[#252B28]/10'
                        }`}
                        title={item.settled ? 'Mark pending' : 'Mark settled'}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{item.settled ? 'Settled' : 'Mark Settled'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* EXPORT MOVE-IN HANDOVER REPORT MODAL (PRINT READY)                    */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {exportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden p-6 sm:p-8 space-y-5 max-h-[90vh] flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-[#252B28]/10 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center">
                    <Printer className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#1C221F]">
                      Move-In Handover Inspection Report
                    </h3>
                    <span className="text-[10px] text-[#5A6560]">
                      Printable inventory summary for landlord & co-licensee signing
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Printable Body */}
              <div className="flex-1 overflow-y-auto space-y-4 font-sans text-xs text-[#252B28] leading-relaxed select-text p-2">
                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#252B28]/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#345348]">
                      Tru-Nest Certified Move-In Record
                    </span>
                    <span className="font-mono text-[10px] text-[#5A6560]">
                      {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                  <p>
                    <strong>Co-Tenants / Licensees:</strong> {currentUserName} & {partnerName}
                  </p>
                  <p>
                    <strong>Total Verified Room Records:</strong> {snapshots.length} item(s) captured
                  </p>
                </div>

                <div className="space-y-3">
                  {snapshots.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-[#252B28]/10 flex items-center gap-3 bg-white"
                    >
                      <img
                        src={item.photo_url}
                        alt={item.room_area}
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-[#252B28]/10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-[#1C221F]">
                            #{idx + 1} {item.room_area}
                          </span>
                          <span className="text-[10px] font-mono text-[#5A6560]">
                            {new Date(item.captured_at).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A6560] mt-0.5 truncate">
                          {item.condition_note || 'Standard condition verified.'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-[#252B28]/10 text-[10px] text-[#858C87] space-y-1">
                  <p>
                    This inspection dossier documents pre-existing fixtures, wear, and structural condition at tenancy inception. Intended to be referenced against the security deposit under Maharashtra Rent Control guidelines.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#252B28]/10">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5A6560] hover:text-[#1C221F]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-minimal-xs active:scale-95"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Digital Maharashtra Leave & License Generator Modal */}
      <LeaveLicenseGeneratorModal
        isOpen={isLeaveLicenseModalOpen}
        onClose={() => setIsLeaveLicenseModalOpen(false)}
        creatorId={currentUserId}
        creatorName={currentUserName}
        partnerName={partnerName}
        squadId={squad.id}
        initialRent={squad.combined_budget || 40000}
        initialDeposit={(squad.combined_budget || 40000) * 2}
        initialLocality={squad.target_locality || 'Baner'}
        onDocumentCreated={() => {
          showToast('Official Maharashtra Leave & License agreement generated!');
        }}
      />
    </div>
  );
};

// Also export alias LivingOsSection for backwards compatibility
export { LivingOsWorkspace as LivingOsSection };
export default LivingOsWorkspace;
