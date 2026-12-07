import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { playTap, playSuccess } from '../../utils/soundEngine';
import { monetizationService } from '../../services/monetizationService';
import type { UserPassRow } from '../../types/database.types';
import { SandboxCheckoutModal } from './SandboxCheckoutModal';

export interface UrgencyPassBannerProps {
  userId: string;
  activePass: UserPassRow | null;
  onPassActivated: (pass: UserPassRow) => void;
  locality?: string;
  className?: string;
}

export const UrgencyPassBanner: React.FC<UrgencyPassBannerProps> = ({
  userId,
  activePass,
  onPassActivated,
  locality = 'Pune',
  className = '',
}) => {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Calculate days remaining if active
  const daysLeft = activePass
    ? Math.max(
        0,
        Math.ceil(
          (new Date(activePass.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const handlePaymentSuccess = async () => {
    setLoading(true);
    try {
      const res = await monetizationService.activateUrgencyPassSandbox(userId);
      if (res.success && res.pass) {
        onPassActivated(res.pass);
      }
    } catch (err) {
      console.error('Error activating urgency pass:', err);
    } finally {
      setLoading(false);
    }
  };

  // 1. ACTIVE PASS STATE
  if (activePass && daysLeft > 0) {
    return (
      <div
        className={`p-4 sm:p-5 rounded-3xl bg-[#14221E] text-white border border-[#345348]/40 shadow-minimal-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#345348] text-[#DCE7DC] flex items-center justify-center shrink-0 shadow-minimal-xs">
            <Zap className="w-5 h-5 text-[#DCE7DC]" strokeWidth={2} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-sm sm:text-base text-white">
                Move-In Priority Active
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#345348] text-[#DCE7DC] border border-white/10 tabular-nums">
                {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">
              Ranked top-of-feed in {locality} with unlimited direct viewing requests.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="px-3 py-1.5 rounded-xl bg-white/20 text-white/90 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#DCE7DC]" />
            <span>Priority Badge Enabled</span>
          </span>
        </div>
      </div>
    );
  }

  // 2. UPGRADE PROMO STATE
  return (
    <>
      <div
        className={`relative overflow-hidden p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#DCE7DC]/70 via-[#F8F7F3] to-[#DCE7DC]/50 border border-[#345348]/25 shadow-minimal-md ${className}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#345348] text-white flex items-center gap-1 shadow-minimal-xs">
                <Zap className="w-3 h-3 text-[#DCE7DC]" />
                <span>Move-In Fast-Track</span>
              </span>
              <span className="text-xs font-bold text-[#14221E] tabular-nums">
                ₹499 for 21 Days
              </span>
            </div>

            <h3 className="text-base sm:text-lg font-serif font-bold text-[#14221E] leading-snug">
              Tru-Nest 21-Day Urgency Pass · Close your lease 3x faster in {locality}
            </h3>

            {/* Perks Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#243B35]">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#345348]" />
                <span>Top-of-Feed Placement</span>
              </div>
              <span className="text-[#345348]/40">·</span>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#345348]" />
                <span>Unlimited Direct Viewing Requests</span>
              </div>
              <span className="text-[#345348]/40">·</span>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" />
                <span>Priority Move-In Badge</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTap();
                setIsCheckoutOpen(true);
              }}
              className="px-5 py-3 rounded-2xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold flex items-center gap-2 shadow-minimal-md transition active:scale-[0.97]"
            >
              <span>Unlock 21-Day Pass — ₹499</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#DCE7DC]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      <SandboxCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        title="Tru-Nest 21-Day Urgency Pass"
        amount={499}
        description={`Fast-track your flatmate search in ${locality}. Unlocks top-of-feed placement and direct contacts.`}
        perks={[
          `Priority top-of-feed ranking across ${locality} search results`,
          'Unlimited direct connects and space viewing requests',
          'Verified "Priority Move-In" emerald badge on your resident card',
          '21-day continuous duration with automatic expiry',
        ]}
        onPaymentSuccess={handlePaymentSuccess}
      />
    </>
  );
};

export default UrgencyPassBanner;
