import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowLeft, Mail, AlertCircle, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import BrandWordmark from '../components/BrandWordmark';
import { authService } from '../services/authService';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const { error } = await authService.resetPassword(email.trim());
    setLoading(false);

    if (error) {
      setErrorMsg(error);
    } else {
      setSuccess(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#252B28] flex flex-col lg:flex-row relative overflow-hidden font-sans selection:bg-[#DCE7DC] selection:text-[#252B28]">
      {/* ==================================================================== */}
      {/* LEFT SIDE — BRAND EXPERIENCE (~52% on desktop)                       */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[52%] min-h-[380px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden bg-[#F4F5F1] border-b lg:border-b-0 lg:border-r border-[#E9EBE6]">
        {/* Background Architectural Photography */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85"
            alt="Tru-Nest Minimal Living Space"
            className="w-full h-full object-cover object-center filter saturate-[0.85] contrast-[1.05]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#252B28]/85 via-[#252B28]/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#252B28]/60 via-transparent to-transparent" />
        </div>

        {/* Top Header: Brand Identity */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white/90 border border-white/20 flex items-center justify-center shadow-minimal-sm group-hover:scale-105 transition-all">
              <BrandLogo size={22} theme="light" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <BrandWordmark tone="dark" sizeClassName="text-lg" />
                <span className="text-[10px] font-bold text-[#345348] bg-[#DCE7DC] px-2 py-0.5 rounded-full">
                  Pune
                </span>
              </div>
              <span className="text-[11px] font-medium text-white/80">
                Minimal Shared Living
              </span>
            </div>
          </Link>

          <Link
            to="/login"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/20 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>

        {/* Center: Editorial Narrative */}
        <div className="relative z-10 max-w-xl my-8 lg:my-auto text-white">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/25 border border-white/20 text-xs font-semibold text-white mb-5">
              <KeyRound className="w-3.5 h-3.5 text-[#DCE7DC]" />
              <span>Account Recovery</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-display tracking-tight leading-[1.14]">
              Seamless access to your home network.
            </h1>

            <p className="mt-4 text-sm sm:text-base text-white/80 leading-relaxed max-w-lg">
              Enter your registered email address to receive secure password recovery instructions.
            </p>
          </motion.div>
        </div>

        {/* Bottom Bar: Trust Indicators */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-white/80">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
            Encrypted & Verified Authentication
          </span>
          <span className="font-mono text-[11px]">Pune, MH</span>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT SIDE — RECOVERY WORKSPACE (~48% on desktop)                    */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[48%] bg-[#F8F7F3] flex flex-col justify-between p-8 sm:p-12 lg:p-16 z-10">
        <div className="w-full max-w-md mx-auto my-auto py-4">
          {/* Top Breadcrumb */}
          <div className="flex items-center justify-between mb-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#858C87]">
              Password Reset
            </span>
            <Link
              to="/login"
              className="text-xs font-semibold text-[#858C87] hover:text-[#252B28] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
            </Link>
          </div>

          {/* Form Card */}
          <div className="bg-white p-6 sm:p-8 rounded-[28px] border border-[#1C221F]/[0.08] shadow-[0_1px_2px_rgba(20,34,30,0.04),0_8px_24px_-4px_rgba(20,34,30,0.06),inset_0_1px_0_0_rgba(255,255,255,0.85)]">
            <div className="mb-6">
              <h2 className="font-serif text-2xl sm:text-3xl text-[#243B35] tracking-[-0.03em] font-normal">
                Reset your password
              </h2>
              <p className="text-xs sm:text-sm text-[#858C87] mt-1 leading-relaxed">
                We'll email you a secure link to reset your account credentials.
              </p>
            </div>

            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </motion.div>
            )}

            {success ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#DCE7DC] border border-[#345348]/20 text-[#243B35]">
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <CheckCircle2 className="w-4 h-4 text-[#345348]" />
                    <span>Reset Link Dispatched</span>
                  </div>
                  <p className="text-xs text-[#345348]/90 leading-relaxed">
                    Check your email inbox at <strong className="font-semibold">{email}</strong> for instructions to set your new password.
                  </p>
                </div>

                <Link
                  to="/login"
                  className="w-full py-3 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-minimal-xs"
                >
                  <ArrowLeft className="w-4 h-4 text-white/80" />
                  <span>Return to Sign In</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#345348] hover:bg-[#243B35] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-minimal-xs active:scale-[0.97] mt-2"
                >
                  <span>{loading ? 'Sending link...' : 'Send Reset Link'}</span>
                  <ArrowRight className="w-4 h-4 text-white/80" />
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-[#E9EBE6] text-center">
              <Link to="/login" className="text-xs text-[#858C87] hover:text-[#252B28] font-medium">
                Remember your password? <span className="text-[#345348] font-bold underline">Sign in</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="w-full max-w-md mx-auto pt-4 text-center text-xs text-[#858C87] flex items-center justify-center gap-3">
          <Link to="/" className="hover:text-[#252B28] transition">
            Terms of Service
          </Link>
          <span>·</span>
          <Link to="/" className="hover:text-[#252B28] transition">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link to="/" className="hover:text-[#252B28] transition">
            Pune Standards
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
