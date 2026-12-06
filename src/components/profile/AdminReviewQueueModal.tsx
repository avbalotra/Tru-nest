import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Play,
  Check,
  Clock,
  RotateCcw,
  Loader2,
  User,
  MapPin,
  Building,
  Volume2,
  Eye,
  MessageSquare,
  Video,
  Home,
  Camera,
  FileText,
} from 'lucide-react';
import {
  verificationService,
  type VerificationSubmissionWithUser,
} from '../../services/verificationService';
import {
  propertyService,
  type PropertyWithHost,
} from '../../services/propertyService';
import FaceReviewPanel from './FaceReviewPanel';

interface AdminReviewQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmissionReviewed?: () => void;
}

export const AdminReviewQueueModal: React.FC<AdminReviewQueueModalProps> = ({
  isOpen,
  onClose,
  onSubmissionReviewed,
}) => {
  const [activeTab, setActiveTab] = useState<'liveness' | 'identity' | 'walkthroughs'>('identity');

  // Liveness submissions
  const [submissions, setSubmissions] = useState<VerificationSubmissionWithUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSub, setSelectedSub] = useState<VerificationSubmissionWithUser | null>(null);
  const [evidenceSignedUrl, setEvidenceSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);

  // Face checks waiting for a person (3 failed automatic attempts)
  const [faceCount, setFaceCount] = useState(0);
  const [faceReloadKey, setFaceReloadKey] = useState(0);

  // Space walkthroughs & Home Inspections
  const [walkthroughs, setWalkthroughs] = useState<PropertyWithHost[]>([]);
  const [loadingWalkthroughs, setLoadingWalkthroughs] = useState(false);
  const [selectedWalkthrough, setSelectedWalkthrough] = useState<PropertyWithHost | null>(null);
  const [walkthroughSignedUrl, setWalkthroughSignedUrl] = useState<string | null>(null);
  const [loadingWalkthroughUrl, setLoadingWalkthroughUrl] = useState(false);
  const [isProcessingWalkthrough, setIsProcessingWalkthrough] = useState(false);
  const [meetingLinkInput, setMeetingLinkInput] = useState('');

  // Review Actions State
  const [actionNotes, setActionNotes] = useState('');
  const [actionType, setActionType] = useState<'verified' | 'resubmission_required' | 'rejected' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const data = await verificationService.getPendingSubmissions();
      setSubmissions(data);
      if (data.length > 0 && !selectedSub) {
        handleSelectSubmission(data[0]);
      }
    } catch (err) {
      console.error('Error loading pending submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadWalkthroughs = async () => {
    setLoadingWalkthroughs(true);
    try {
      const data = await propertyService.getPendingWalkthroughs();
      setWalkthroughs(data);
      if (data.length > 0 && !selectedWalkthrough) {
        handleSelectWalkthrough(data[0]);
      }
    } catch (err) {
      console.error('Error loading pending walkthroughs:', err);
    } finally {
      setLoadingWalkthroughs(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setFaceReloadKey(k => k + 1);
      loadSubmissions();
      loadWalkthroughs();
    } else {
      setSelectedSub(null);
      setEvidenceSignedUrl(null);
      setSelectedWalkthrough(null);
      setWalkthroughSignedUrl(null);
      setActionNotes('');
      setActionType(null);
    }
  }, [isOpen]);

  const handleSelectSubmission = async (sub: VerificationSubmissionWithUser) => {
    setSelectedSub(sub);
    setActionNotes('');
    setActionType(null);
    setLoadingUrl(true);
    try {
      const signedUrl = await verificationService.getEvidenceSignedUrl(sub.evidence_storage_path, 300);
      setEvidenceSignedUrl(signedUrl);
    } catch (err) {
      console.error('Error fetching signed evidence URL:', err);
      setEvidenceSignedUrl(null);
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleSelectWalkthrough = async (prop: PropertyWithHost) => {
    setSelectedWalkthrough(prop);
    setMeetingLinkInput(prop.inspection_meeting_link || 'https://meet.google.com/truenest-pune-inspection');
    setLoadingWalkthroughUrl(true);
    try {
      if (prop.walkthrough_video_path) {
        const signedUrl = await propertyService.getWalkthroughSignedUrl(prop.walkthrough_video_path, 300);
        setWalkthroughSignedUrl(signedUrl);
      } else {
        setWalkthroughSignedUrl(null);
      }
    } catch (err) {
      console.error('Error fetching signed walkthrough URL:', err);
      setWalkthroughSignedUrl(null);
    } finally {
      setLoadingWalkthroughUrl(false);
    }
  };

  const handleApproveHomeInspection = async () => {
    if (!selectedWalkthrough) return;
    setIsProcessingWalkthrough(true);
    try {
      const ok = await propertyService.reviewHomeInspection(
        selectedWalkthrough.id,
        'verified_live',
        { inspectionMeetingLink: meetingLinkInput.trim() || undefined }
      );
      if (ok) {
        const remaining = walkthroughs.filter(w => w.id !== selectedWalkthrough.id);
        setWalkthroughs(remaining);
        setFeedbackToast(`Property "${selectedWalkthrough.title}" approved and published live!`);
        setTimeout(() => setFeedbackToast(null), 3000);
        if (remaining.length > 0) {
          handleSelectWalkthrough(remaining[0]);
        } else {
          setSelectedWalkthrough(null);
          setWalkthroughSignedUrl(null);
        }
        onSubmissionReviewed?.();
      } else {
        alert('Failed to approve property inspection');
      }
    } catch (err: any) {
      alert(err.message || 'Error approving property inspection');
    } finally {
      setIsProcessingWalkthrough(false);
    }
  };

  const handleReviewDecision = async (decision: 'verified' | 'resubmission_required' | 'rejected') => {
    if (!selectedSub) return;
    setIsProcessing(true);
    try {
      const res = await verificationService.reviewSubmission(
        selectedSub.id,
        decision,
        actionNotes.trim() ? actionNotes.trim() : undefined
      );

      if (res.success) {
        const remaining = submissions.filter(s => s.id !== selectedSub.id);
        setSubmissions(remaining);
        const decisionLabel =
          decision === 'verified'
            ? 'Approved & Verified'
            : decision === 'resubmission_required'
            ? 'Resubmission Requested'
            : 'Rejected';
        setFeedbackToast(`Resident ${selectedSub.user?.name || 'applicant'}: ${decisionLabel}`);
        setTimeout(() => setFeedbackToast(null), 3000);

        if (remaining.length > 0) {
          handleSelectSubmission(remaining[0]);
        } else {
          setSelectedSub(null);
          setEvidenceSignedUrl(null);
        }
        onSubmissionReviewed?.();
      } else {
        alert(res.error || 'Failed to update submission review');
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred');
    } finally {
      setIsProcessing(false);
      setActionType(null);
    }
  };

  const handleReviewWalkthrough = async (decision: 'verified' | 'rejected') => {
    if (!selectedWalkthrough) return;
    setIsProcessingWalkthrough(true);
    try {
      const ok = await propertyService.reviewWalkthrough(selectedWalkthrough.id, decision);
      if (ok) {
        const remaining = walkthroughs.filter(w => w.id !== selectedWalkthrough.id);
        setWalkthroughs(remaining);
        setFeedbackToast(
          decision === 'verified'
            ? `Space "${selectedWalkthrough.title}" approved! Verified Space badge granted.`
            : `Space "${selectedWalkthrough.title}" walkthrough rejected.`
        );
        setTimeout(() => setFeedbackToast(null), 3000);

        if (remaining.length > 0) {
          handleSelectWalkthrough(remaining[0]);
        } else {
          setSelectedWalkthrough(null);
          setWalkthroughSignedUrl(null);
        }
        onSubmissionReviewed?.();
      } else {
        alert('Failed to update walkthrough status');
      }
    } catch (err: any) {
      alert(err.message || 'Error reviewing walkthrough');
    } finally {
      setIsProcessingWalkthrough(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-5xl h-[90vh] max-h-[820px] bg-[#F8F7F3] rounded-3xl shadow-minimal-xl border border-white/20 flex flex-col overflow-hidden text-[#252B28]"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E9EBE6] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-[#DCE7DC] text-[#243B35] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-serif text-[#243B35]">
                TrueNest Trust & Safety Review Queue
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('identity')}
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold transition ${
                    activeTab === 'identity'
                      ? 'bg-[#345348] text-white'
                      : 'text-[#858C87] hover:text-[#252B28]'
                  }`}
                >
                  Tab 1: Face checks ({faceCount})
                </button>
                <span className="text-[#858C87]/40">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('walkthroughs')}
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold transition ${
                    activeTab === 'walkthroughs'
                      ? 'bg-[#345348] text-white'
                      : 'text-[#858C87] hover:text-[#252B28]'
                  }`}
                >
                  Tab 2: Home Inspection &amp; Video Call ({walkthroughs.length})
                </button>
                {submissions.length > 0 && (
                  <>
                    <span className="text-[#858C87]/40">·</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('liveness')}
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold transition ${
                        activeTab === 'liveness'
                          ? 'bg-[#345348] text-white'
                          : 'text-[#858C87] hover:text-[#252B28]'
                      }`}
                    >
                      Resident Liveness ({submissions.length})
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFaceReloadKey(k => k + 1);
                loadSubmissions();
                loadWalkthroughs();
              }}
              disabled={loading || loadingWalkthroughs}
              className="p-2 rounded-xl bg-[#F4F5F1] hover:bg-[#E9EBE6] text-[#252B28] transition"
              title="Refresh Queue"
            >
              <RotateCcw className={`w-4 h-4 ${(loading || loadingWalkthroughs) ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#F4F5F1] hover:bg-[#E9EBE6] text-[#252B28] transition"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast Feedback */}
        <AnimatePresence>
          {feedbackToast && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mx-6 mt-3 p-3 rounded-2xl bg-[#243B35] text-white text-xs font-semibold flex items-center gap-2 shadow-minimal-md"
            >
              <CheckCircle2 className="w-4 h-4 text-[#DCE7DC]" />
              <span>{feedbackToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TAB 0: FACE CHECKS (manual review) */}
        {activeTab === 'identity' && (
          <FaceReviewPanel
            reloadKey={faceReloadKey}
            onCountChange={setFaceCount}
            onReviewed={message => {
              setFeedbackToast(message);
              setTimeout(() => setFeedbackToast(null), 3000);
              onSubmissionReviewed?.();
            }}
          />
        )}

        {/* TAB 1: RESIDENT LIVENESS */}
        {activeTab === 'liveness' && (
          <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Submissions Sidebar (List) */}
            <div className="md:col-span-4 border-r border-[#E9EBE6] bg-white overflow-y-auto p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#858C87] px-2 mb-2">
                Pending Submissions ({submissions.length})
              </div>

              {loading && submissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#858C87] flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#345348]" />
                  <span>Loading submissions...</span>
                </div>
              ) : submissions.length === 0 ? (
                <div className="p-8 text-center bg-[#F8F7F3] rounded-2xl border border-dashed border-[#E9EBE6] text-[#858C87] text-xs">
                  <CheckCircle2 className="w-8 h-8 text-[#345348] mx-auto mb-2 opacity-50" />
                  <span>Queue is clear! Zero pending applicant verifications.</span>
                </div>
              ) : (
                submissions.map(sub => {
                  const isSelected = selectedSub?.id === sub.id;
                  const profile = sub.user;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubmission(sub)}
                      className={`w-full text-left p-3 rounded-2xl transition border flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#DCE7DC]/60 border-[#345348]/40 shadow-minimal-xs'
                          : 'bg-[#F8F7F3] border-transparent hover:border-[#E9EBE6]'
                      }`}
                    >
                      <img
                        src={
                          (profile?.photos && profile.photos[0]) ||
                          profile?.image_url ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
                        }
                        alt={profile?.name || 'Resident'}
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#E9EBE6]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-serif font-bold text-sm text-[#243B35] truncate">
                            {profile?.name || 'Applicant'}
                          </h4>
                          <span className="text-[10px] text-[#858C87]">
                            {new Date(sub.created_at).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#858C87] truncate">
                          {profile?.locality || 'Pune'}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-white text-[9px] font-mono font-bold text-[#345348] border border-[#E9EBE6]">
                            Challenge: {sub.challenge_phrase}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Review Pane */}
            <div className="md:col-span-8 overflow-y-auto p-6 bg-[#F8F7F3] flex flex-col justify-between">
              {selectedSub ? (
                <div className="space-y-5">
                  {/* Video Evidence Player & Challenge Banner */}
                  <div className="bg-white p-5 rounded-3xl border border-[#E9EBE6] shadow-minimal-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F4F5F1] pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348] block">
                          Assigned Challenge Phrase
                        </span>
                        <p className="font-serif italic text-base text-[#243B35] font-bold">
                          &ldquo;{selectedSub.challenge_phrase}&rdquo;
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#DCE7DC] text-[#243B35] font-mono font-bold text-xs">
                        Challenge Verified
                      </span>
                    </div>

                    <div className="relative aspect-video rounded-2xl bg-black overflow-hidden flex items-center justify-center">
                      {loadingUrl ? (
                        <div className="flex flex-col items-center gap-2 text-white/70 text-xs">
                          <Loader2 className="w-6 h-6 animate-spin text-[#DCE7DC]" />
                          <span>Generating authenticated 5-minute signed stream...</span>
                        </div>
                      ) : evidenceSignedUrl ? (
                        <video
                          controls
                          playsInline
                          src={evidenceSignedUrl}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-white/60 text-xs text-center p-4">
                          Failed to load video stream or link expired.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Registered Resident Profile Comparison */}
                  <div className="bg-white p-5 rounded-3xl border border-[#E9EBE6] shadow-minimal-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348] block mb-3">
                      Resident Photographs (Profile Comparison)
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {Array.from({ length: 6 }).map((_, i) => {
                        const photo = selectedSub.user?.photos?.[i];
                        return (
                          <div
                            key={i}
                            className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F4F5F1] border border-[#E9EBE6]"
                          >
                            {photo ? (
                              <img src={photo} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-[#858C87] font-mono">
                                0{i + 1}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reviewer Note Input */}
                  {actionType && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-white p-4 rounded-3xl border border-[#E9EBE6] shadow-minimal-xs space-y-2"
                    >
                      <label className="text-xs font-bold text-[#243B35] block">
                        {actionType === 'resubmission_required'
                          ? 'Resubmission Instructions for Resident:'
                          : 'Reason for Rejection:'}
                      </label>
                      <textarea
                        value={actionNotes}
                        onChange={e => setActionNotes(e.target.value)}
                        rows={2}
                        placeholder={
                          actionType === 'resubmission_required'
                            ? 'e.g. Please speak clearly in better lighting, could not hear the challenge phrase code.'
                            : 'e.g. Video did not match registered resident photographs.'
                        }
                        className="w-full p-3 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs text-[#252B28] focus:outline-none focus:border-[#345348]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActionType(null)}
                          className="px-3 py-1.5 rounded-xl bg-[#F4F5F1] text-xs font-semibold text-[#252B28]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewDecision(actionType)}
                          disabled={isProcessing}
                          className={`px-4 py-1.5 rounded-xl text-xs font-bold text-white transition flex items-center gap-1.5 ${
                            actionType === 'resubmission_required'
                              ? 'bg-orange-600 hover:bg-orange-700'
                              : 'bg-rose-600 hover:bg-rose-700'
                          }`}
                        >
                          {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          <span>Confirm Decision</span>
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {/* Bottom Decision Bar */}
                  {!actionType && (
                    <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setActionType('rejected')}
                        disabled={isProcessing}
                        className="px-4 py-2.5 rounded-2xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionType('resubmission_required')}
                        disabled={isProcessing}
                        className="px-4 py-2.5 rounded-2xl bg-white hover:bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold transition"
                      >
                        Request Resubmission
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewDecision('verified')}
                        disabled={isProcessing}
                        className="px-6 py-2.5 rounded-2xl bg-[#243B35] hover:bg-[#1a2b26] text-white text-xs font-bold transition flex items-center gap-2 shadow-minimal-sm"
                      >
                        {isProcessing ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#DCE7DC]" />
                        ) : (
                          <Check className="w-4 h-4 text-[#DCE7DC]" />
                        )}
                        <span>Approve & Verify Resident</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#858C87]">
                  Select a submission from the sidebar to review evidence
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SPACE WALKTHROUGHS */}
        {activeTab === 'walkthroughs' && (
          <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Walkthroughs Sidebar (List) */}
            <div className="md:col-span-4 border-r border-[#E9EBE6] bg-white overflow-y-auto p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#345348] px-2 mb-2 flex items-center justify-between">
                <span>Pending Space Walkthroughs</span>
                <span className="font-mono text-xs">{walkthroughs.length}</span>
              </div>

              {loadingWalkthroughs && walkthroughs.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#858C87] flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#345348]" />
                  <span>Loading walkthrough queue...</span>
                </div>
              ) : walkthroughs.length === 0 ? (
                <div className="p-8 text-center bg-[#F8F7F3] rounded-2xl border border-dashed border-[#E9EBE6] text-[#858C87] text-xs">
                  <CheckCircle2 className="w-8 h-8 text-[#345348] mx-auto mb-2 opacity-50" />
                  <span>Zero pending space walkthroughs to review!</span>
                </div>
              ) : (
                walkthroughs.map(prop => {
                  const isSelected = selectedWalkthrough?.id === prop.id;
                  const cover = prop.images?.[0] || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80';
                  return (
                    <button
                      key={prop.id}
                      type="button"
                      onClick={() => handleSelectWalkthrough(prop)}
                      className={`w-full text-left p-3 rounded-2xl transition border flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#DCE7DC]/60 border-[#345348]/40 shadow-minimal-xs'
                          : 'bg-[#F8F7F3] border-transparent hover:border-[#E9EBE6]'
                      }`}
                    >
                      <img
                        src={cover}
                        alt={prop.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E9EBE6]"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="font-serif font-bold text-sm text-[#243B35] truncate">
                          {prop.title}
                        </h4>
                        <p className="text-[11px] text-[#858C87] truncate">
                          {prop.locality}, Pune · ₹{Number(prop.rent).toLocaleString('en-IN')}/mo
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-[10px] font-bold text-[#345348] border border-[#E9EBE6]">
                            <Video className="w-3 h-3 text-[#345348]" />
                            <span>10s Video</span>
                          </span>
                          <span className="text-[10px] text-[#858C87]">
                            Host: {prop.profiles?.name || 'Resident Host'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Walkthrough Review Player Pane */}
            <div className="md:col-span-8 overflow-y-auto p-6 bg-[#F8F7F3] flex flex-col justify-between">
              {selectedWalkthrough ? (
                <div className="space-y-5">
                  <div className="bg-white p-5 rounded-3xl border border-[#E9EBE6] shadow-minimal-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F4F5F1] pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348] block">
                          Listing Walkthrough Evidence
                        </span>
                        <h3 className="font-serif text-lg font-bold text-[#243B35]">
                          {selectedWalkthrough.title}
                        </h3>
                        <p className="text-xs text-[#858C87]">
                          {selectedWalkthrough.locality}, Pune · {selectedWalkthrough.room_type} · ₹{Number(selectedWalkthrough.rent).toLocaleString('en-IN')}/mo
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] font-bold text-xs flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Continuous Live Capture</span>
                      </span>
                    </div>

                    {/* Walkthrough Video Player */}
                    <div className="relative aspect-video rounded-2xl bg-black overflow-hidden flex items-center justify-center">
                      {loadingWalkthroughUrl ? (
                        <div className="flex flex-col items-center gap-2 text-white/70 text-xs">
                          <Loader2 className="w-6 h-6 animate-spin text-[#DCE7DC]" />
                          <span>Generating authenticated 5-minute signed stream...</span>
                        </div>
                      ) : walkthroughSignedUrl ? (
                        <video
                          controls
                          playsInline
                          src={walkthroughSignedUrl}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-white/60 text-xs text-center p-4">
                          Walkthrough video unavailable or storage file missing.
                        </div>
                      )}
                    </div>

                    {/* Inspection Mode & Slot Details */}
                    <div className="p-3.5 rounded-2xl bg-[#DCE7DC]/40 border border-[#345348]/25 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#345348] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#345348]" />
                          <span>
                            Inspection Mode: {selectedWalkthrough.verification_mode === 'in_person_visit' ? 'Pune Field Team Visit' : 'Live 5-Min Video Call'}
                          </span>
                        </span>
                        <span className="text-[10px] bg-[#345348] text-white px-2.5 py-0.5 rounded-full font-mono">
                          Slot: {selectedWalkthrough.inspection_slot || 'Pending Host Selection'}
                        </span>
                      </div>
                    </div>

                    {/* All Home Photos Gallery (5 to 8 photos) */}
                    {((selectedWalkthrough.home_photo_urls && selectedWalkthrough.home_photo_urls.length > 0) || (selectedWalkthrough.images && selectedWalkthrough.images.length > 0)) && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#14221E] flex items-center gap-1.5">
                            <Home className="w-3.5 h-3.5 text-[#345348]" />
                            <span>Uploaded Home Photos ({((selectedWalkthrough.home_photo_urls || selectedWalkthrough.images)?.length)} uploaded)</span>
                          </span>
                          <span className="text-[10px] font-mono text-[#5A6560]">
                            Direct from property-photos
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(selectedWalkthrough.home_photo_urls || selectedWalkthrough.images || []).map((imgUrl, idx) => (
                            <div key={idx} className="aspect-[4/3] rounded-xl overflow-hidden bg-black relative border border-[#E9EBE6]">
                              <img src={imgUrl} alt={`Room ${idx + 1}`} className="w-full h-full object-cover" />
                              <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
                                Photo #{idx + 1}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Host Details */}
                    <div className="p-3.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs space-y-1">
                      <span className="font-bold text-[#1C221F] block">Host Verification Status</span>
                      <p className="text-[#5A6560]">
                        Name: {selectedWalkthrough.profiles?.name || 'Resident'} · Profession: {selectedWalkthrough.profiles?.profession || 'Verified Host'} · Locality: {selectedWalkthrough.locality}
                      </p>
                      <p className="text-[#858C87] text-[11px]">
                        Verify that the video depicts a genuine residential interior without broker watermarks, stock overlays, or discrepancies.
                      </p>
                    </div>

                    {/* Video Call Link Input (Admin Control) */}
                    <div className="p-4 rounded-2xl bg-white border border-[#345348]/20 space-y-2">
                      <label className="text-xs font-bold text-[#14221E] flex items-center justify-between">
                        <span>Video Call Inspection Meeting Link</span>
                        <span className="text-[10px] font-normal text-[#5A6560]">Shared with homeowner</span>
                      </label>
                      <input
                        type="text"
                        value={meetingLinkInput}
                        onChange={e => setMeetingLinkInput(e.target.value)}
                        placeholder="https://meet.google.com/truenest-pune-inspection"
                        className="w-full px-3 py-2 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs font-mono text-[#14221E] focus:outline-none focus:border-[#345348]"
                      />
                    </div>
                  </div>

                  {/* Decision Buttons */}
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => handleReviewWalkthrough('rejected')}
                      disabled={isProcessingWalkthrough}
                      className="px-5 py-2.5 rounded-2xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition active:scale-95"
                    >
                      Reject Listing
                    </button>
                    <button
                      type="button"
                      onClick={handleApproveHomeInspection}
                      disabled={isProcessingWalkthrough}
                      className="px-6 py-2.5 rounded-2xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition flex items-center gap-2 shadow-minimal-sm active:scale-95"
                    >
                      {isProcessingWalkthrough ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#DCE7DC]" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
                      )}
                      <span>Approve &amp; Publish Live</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#858C87]">
                  Select a space walkthrough from the sidebar to inspect video
                </div>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
