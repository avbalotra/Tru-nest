import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Lock, ScanFace, ShieldCheck } from 'lucide-react';
import { useFaceVerification } from '../../context/FaceVerificationContext';
import { formatFaceDate } from '../TrustBadgeStrip';
import { CAPTURE_RETENTION_DAYS } from '../../lib/face/config';

/**
 * Trust card on My Profile: the signed-in user's face verification.
 * (Replaces the old ID-document and video-selfie verification.)
 */
export const TrustVerificationCard: React.FC = () => {
  const { status, verifiedAt, openVerification } = useFaceVerification();

  const pill =
    status === 'verified' ? (
      <span className="px-3 py-1 rounded-full bg-[#DCE7DC] text-[#243B35] text-[11px] font-bold border border-[#345348]/20 flex items-center gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#345348]" />
        Face verified
      </span>
    ) : status === 'manual_review' ? (
      <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200 flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        In review
      </span>
    ) : status === 'failed' ? (
      <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-800 text-[11px] font-bold border border-rose-200 flex items-center gap-1.5">
        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
        Try again
      </span>
    ) : (
      <span className="px-3 py-1 rounded-full bg-[#F4F5F1] text-[#6A706C] text-[11px] font-bold border border-[#E9EBE6]">
        Not verified
      </span>
    );

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#E9EBE6] shadow-minimal-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              status === 'verified' ? 'bg-[#DCE7DC] text-[#243B35]' : 'bg-[#F4F5F1] text-[#345348]'
            }`}
          >
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-serif text-[#243B35] leading-snug">Face verification</h3>
            <p className="text-xs text-[#858C87] mt-0.5">Live face scan matched to your main photo</p>
          </div>
        </div>
        {pill}
      </div>

      <div className="mt-4 pt-4 border-t border-[#E9EBE6] space-y-3">
        {status === 'verified' ? (
          <div className="p-3.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs text-[#345348] flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#345348] shrink-0" />
            <span>
              Face verified{verifiedAt ? ` on ${formatFaceDate(verifiedAt)}` : ''}. Other residents see the Face verified
              badge on your profile. Changing your main photo means scanning again.
            </span>
          </div>
        ) : status === 'manual_review' ? (
          <p className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 leading-relaxed">
            A person on our team is comparing your scan with your main photo, usually within a day. We’ll notify you when
            it’s done.
          </p>
        ) : (
          <p className="text-xs text-[#6A706C] leading-relaxed">
            Flatmates and Homes open once you pass a 30-second live face check. No ID documents needed.
          </p>
        )}

        <p className="text-[11px] text-[#858C87] flex items-start gap-1.5">
          <Lock className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>
            We keep your result, its date, a match score and one scan photo for review. The photo is deleted{' '}
            {CAPTURE_RETENTION_DAYS} days after a decision.
          </span>
        </p>

        {status !== 'verified' && (
          <button
            type="button"
            onClick={() => openVerification('profile')}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-2xl bg-[#243B35] hover:bg-[#1a2b26] active:scale-[0.98] text-white text-xs font-bold transition flex items-center justify-center gap-2"
          >
            <ScanFace className="w-4 h-4 text-[#DCE7DC]" />
            {status === 'manual_review' ? 'See review status' : 'Verify now'}
          </button>
        )}
      </div>
    </div>
  );
};

export default TrustVerificationCard;
