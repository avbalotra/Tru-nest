import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  MapPin,
  Check,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import BrandWordmark from '../components/BrandWordmark';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Recovery link update state
  const [isResetCallback, setIsResetCallback] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes('type=recovery') || window.location.hash.includes('reset')) {
      setIsResetCallback(true);
    }
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await authService.signIn(email.trim(), password);
    setLoading(false);

    if (error) {
      setErrorMsg(error);
    } else if (data?.user) {
      await refreshProfile();
      const stateFrom = (location.state as { from?: { pathname: string; search?: string } })?.from;
      const redirectQuery = new URLSearchParams(location.search).get('redirect');
      const destination = stateFrom
        ? `${stateFrom.pathname}${stateFrom.search || ''}`
        : (redirectQuery || '/discover');
      navigate(destination);
    }
  };

  const handleUpdateNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    const { error } = await authService.updatePassword(newPassword);
    setLoading(false);

    if (error) {
      setErrorMsg(error);
    } else {
      setPasswordUpdated(true);
      setTimeout(() => {
        setIsResetCallback(false);
        navigate('/discover');
      }, 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#252B28] flex flex-col lg:flex-row relative overflow-hidden font-sans selection:bg-[#DCE7DC] selection:text-[#252B28]">
      {/* ==================================================================== */}
      {/* LEFT SIDE — BRAND EXPERIENCE (~52% on desktop)                       */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[52%] min-h-[460px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden bg-[#F4F5F1] border-b lg:border-b-0 lg:border-r border-[#E9EBE6]">
        {/* Background Architectural Living Space with Crisp Minimal Tone */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85"
            alt="Tru-Nest Minimal Living Space"
            className="w-full h-full object-cover object-center filter saturate-[0.85] contrast-[1.05]"
          />
          {/* Subtle light editorial overlay */}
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
            to="/"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/20 transition"
          >
            Explore Platform &rarr;
          </Link>
        </div>

        {/* Center: Editorial Narrative & Pune Living */}
        <div className="relative z-10 max-w-xl my-8 lg:my-auto text-white">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {/* Tagline pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/25 border border-white/20 text-xs font-semibold text-white mb-5">
              <Sparkles className="w-3.5 h-3.5 text-[#DCE7DC]" />
              <span>Lifestyle-Based Flatmate Discovery · Pune</span>
            </div>

            {/* Headline */}
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-white tracking-[-0.03em] leading-[1.04] text-balance font-normal">
              Find your people. <br />
              <span className="italic font-normal text-[#DCE7DC]">Find your place.</span>
            </h1>

            {/* Supporting Text */}
            <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
              Match with compatible flatmates based on sleep rhythms, cleanliness standards, and everyday habits in Pune’s best neighborhoods.
            </p>

            {/* Three Editorial Trust Guarantees */}
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-white/20 pt-5">
              <div className="p-3 rounded-2xl bg-black/45 border border-white/10">
                <span className="text-[10px] font-bold font-mono text-[#DCE7DC] block">01</span>
                <p className="text-xs font-bold text-white mt-0.5">100% Real Profiles</p>
                <p className="text-[11px] text-white/70 mt-0.5">Mandatory 6 photos</p>
              </div>

              <div className="p-3 rounded-2xl bg-black/45 border border-white/10">
                <span className="text-[10px] font-bold font-mono text-[#DCE7DC] block">02</span>
                <p className="text-xs font-bold text-white mt-0.5">Zero Brokers</p>
                <p className="text-[11px] text-white/70 mt-0.5">Direct flatmate connections</p>
              </div>

              <div className="p-3 rounded-2xl bg-black/45 border border-white/10">
                <span className="text-[10px] font-bold font-mono text-[#DCE7DC] block">03</span>
                <p className="text-xs font-bold text-white mt-0.5">Explainable Math</p>
                <p className="text-[11px] text-white/70 mt-0.5">7-pillar lifestyle compatibility</p>
              </div>
            </div>
          </motion.div>

          {/* Floating Minimal Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mt-6 p-4 rounded-xl bg-white/95 text-[#252B28] shadow-minimal-lg max-w-md hidden sm:block border border-white/30"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-3">
                <img
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
                  alt="Ananya Roy"
                  className="w-9 h-9 rounded-lg object-cover ring-1 ring-[#E9EBE6]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#252B28]">Ananya Roy, 24</p>
                    <span className="text-[9px] font-bold text-[#345348] bg-[#DCE7DC] px-1.5 py-0.2 rounded-full">
                      Verified
                    </span>
                  </div>
                  <p className="text-[11px] text-[#858C87] flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#345348]" /> Baner, Pune · Product Designer
                  </p>
                </div>
              </div>
              <div className="px-2.5 py-0.5 rounded-full bg-[#DCE7DC] text-[#345348] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#345348]" />
                <span className="text-[11px] font-bold font-display">94% Match</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 py-1.5 px-2.5 rounded-lg bg-[#F8F7F3] border border-[#E9EBE6] text-[11px]">
              <div>
                <span className="text-[#858C87] block text-[9px] uppercase font-bold">Budget</span>
                <span className="text-[#252B28] font-bold">₹20,000</span>
              </div>
              <div>
                <span className="text-[#858C87] block text-[9px] uppercase font-bold">Rhythm</span>
                <span className="text-[#345348] font-bold">Early bird</span>
              </div>
              <div>
                <span className="text-[#858C87] block text-[9px] uppercase font-bold">Cleanliness</span>
                <span className="text-[#252B28] font-bold">Neat</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Bar: Trust Indicators */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-white/80">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
            Verified Pune Residents · Zero Brokerage
          </span>
          <span className="font-mono text-[11px]">Pune, MH</span>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT SIDE — AUTHENTICATION WORKSPACE (~48% on desktop)              */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[48%] bg-[#F8F7F3] flex flex-col justify-between p-8 sm:p-12 lg:p-16 z-10">
        <div className="w-full max-w-md mx-auto my-auto py-4">
          {/* Top Breadcrumb */}
          <div className="flex items-center justify-between mb-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#858C87]">
              Resident Portal
            </span>
            <Link
              to="/signup"
              className="text-xs font-semibold text-[#858C87] hover:text-[#252B28] transition"
            >
              Need an account? <span className="text-[#345348] font-bold underline">Sign up</span>
            </Link>
          </div>

          {/* Form Card */}
          <div className="bg-white p-6 sm:p-8 rounded-[28px] border border-[#1C221F]/[0.08] shadow-[0_1px_2px_rgba(20,34,30,0.04),0_8px_24px_-4px_rgba(20,34,30,0.06),inset_0_1px_0_0_rgba(255,255,255,0.85)]">
            {/* Heading */}
            <div className="mb-6">
              <h2 className="font-serif text-2xl sm:text-3xl text-[#243B35] tracking-[-0.03em] font-normal">
                {isResetCallback ? 'Set New Password' : 'Sign in'}
              </h2>
              <p className="text-xs sm:text-sm text-[#858C87] mt-1 leading-relaxed">
                {isResetCallback
                  ? 'Choose a new password for your account.'
                  : 'Access your flatmate matches, messages, and verified shared spaces.'}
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

            {passwordUpdated && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mb-5 p-3.5 rounded-xl bg-[#DCE7DC] border border-[#345348]/20 text-[#243B35] text-xs font-bold flex items-center gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#345348] shrink-0" />
                <span>Password updated successfully! Entering dashboard...</span>
              </motion.div>
            )}

            {isResetCallback ? (
              /* Reset Callback Password Update Form */
              <form onSubmit={handleUpdateNewPassword} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      type="password"
                      required
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      type="password"
                      required
                      placeholder="Re-enter new password"
                      value={confirmNewPassword}
                      onChange={e => setConfirmNewPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#345348] hover:bg-[#243B35] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-minimal-xs active:scale-[0.97] mt-2"
                >
                  <span>{loading ? 'Updating password...' : 'Save Password & Continue'}</span>
                  <ArrowRight className="w-4 h-4 text-white/80" />
                </button>
              </form>
            ) : (
              /* Standard Sign In Form */
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                    Email Address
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

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-[#252B28]">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs text-[#345348] hover:underline font-semibold"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-[#858C87] hover:text-[#252B28] transition"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Option */}
                <div className="flex items-center justify-between py-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-[#858C87] select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#E9EBE6] text-[#345348] focus:ring-[#345348] cursor-pointer"
                    />
                    <span>Remember this browser</span>
                  </label>
                </div>

                {/* Primary Sign In Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#345348] hover:bg-[#243B35] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-minimal-xs active:scale-[0.97] mt-2"
                >
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4 text-white/80" />
                </button>
              </form>
            )}

            {/* Divider */}
            <div className="my-6 flex items-center">
              <div className="h-[1px] bg-[#E9EBE6] flex-1" />
              <span className="text-[10px] font-semibold text-[#858C87] uppercase tracking-wider px-3">
                Secure Supabase Auth
              </span>
              <div className="h-[1px] bg-[#E9EBE6] flex-1" />
            </div>

            {/* Create Account Link */}
            <div className="p-3.5 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] text-center">
              <p className="text-xs text-[#858C87]">
                New to Tru-Nest?{' '}
                <Link to="/signup" className="text-[#345348] font-bold hover:underline ml-1">
                  Create resident account &rarr;
                </Link>
              </p>
            </div>
          </div>
        </div>

        {/* Form Footer: Terms & Privacy */}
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

export default LoginPage;
