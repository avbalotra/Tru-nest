import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  MapPin,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import BrandWordmark from '../components/BrandWordmark';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validation
    if (!name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }
    if (!agreeTerms) {
      setErrorMsg('Please accept the Terms of Service to continue.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await authService.signUp(email.trim(), password, name.trim(), 'Pune', 'Baner');
      setLoading(false);

      if (error) {
        if (error.toLowerCase().includes('already registered')) {
          setErrorMsg('An account with this email already exists. Please sign in instead.');
        } else {
          setErrorMsg(error);
        }
        return;
      }

      // Check if session was created directly or if email confirmation is required
      if (data?.session) {
        await refreshProfile();
        navigate('/onboarding');
      } else {
        setSuccessMsg(
          'Account created successfully! Check your email inbox to confirm your account, then sign in.'
        );
      }
    } catch {
      setLoading(false);
      setErrorMsg('An unexpected error occurred during registration. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#252B28] flex flex-col lg:flex-row relative overflow-hidden font-sans selection:bg-[#DCE7DC] selection:text-[#252B28]">
      {/* ==================================================================== */}
      {/* LEFT SIDE — BRAND EXPERIENCE (~52% on desktop)                       */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[52%] min-h-[460px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden bg-[#F4F5F1] border-b lg:border-b-0 lg:border-r border-[#E9EBE6]">
        {/* Background Architectural Living Space */}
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
            Already a resident? Sign In &rarr;
          </Link>
        </div>

        {/* Center: Editorial Narrative & Community */}
        <div className="relative z-10 max-w-xl my-8 lg:my-auto text-white">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {/* Tagline pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/25 border border-white/20 text-xs font-semibold text-white mb-5">
              <Sparkles className="w-3.5 h-3.5 text-[#DCE7DC]" />
              <span>Pune Shared Living & Flatmate Network</span>
            </div>

            {/* Headline */}
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-white tracking-[-0.03em] leading-[1.04] text-balance font-normal">
              Start living with <br />
              <span className="italic font-normal text-[#DCE7DC]">people you love.</span>
            </h1>

            {/* Supporting Text */}
            <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
              Create your profile to match on living rhythms, cleanliness, cooking habits, and shared interests in Pune’s top localities.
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
                <p className="text-[11px] text-white/70 mt-0.5">7-pillar compatibility</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Bar: Trust Indicators */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-white/80">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#DCE7DC]" />
            Genuine Human Residents Only
          </span>
          <span className="font-mono text-[11px]">Pune, Maharashtra</span>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT SIDE — REGISTRATION WORKSPACE (~48% on desktop)                */}
      {/* ==================================================================== */}
      <div className="relative w-full lg:w-[48%] bg-[#F8F7F3] flex flex-col justify-between p-8 sm:p-12 lg:p-16 z-10">
        <div className="w-full max-w-md mx-auto my-auto py-4">
          {/* Top Breadcrumb */}
          <div className="flex items-center justify-between mb-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#858C87]">
              Get Started
            </span>
            <Link
              to="/login"
              className="text-xs font-semibold text-[#858C87] hover:text-[#252B28] transition"
            >
              Have an account? <span className="text-[#345348] font-bold underline">Sign in</span>
            </Link>
          </div>

          {/* Form Card */}
          <div className="bg-white p-6 sm:p-8 rounded-[28px] border border-[#1C221F]/[0.08] shadow-[0_1px_2px_rgba(20,34,30,0.04),0_8px_24px_-4px_rgba(20,34,30,0.06),inset_0_1px_0_0_rgba(255,255,255,0.85)]">
            {/* Heading */}
            <div className="mb-6">
              <h2 className="font-serif text-2xl sm:text-3xl text-[#243B35] tracking-[-0.03em] font-normal">
                Create your account
              </h2>
              <p className="text-xs sm:text-sm text-[#858C87] mt-1 leading-relaxed">
                Connect with compatible flatmates in Pune in minutes.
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

            {successMsg && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mb-5 p-3.5 rounded-xl bg-[#DCE7DC] border border-[#345348]/20 text-[#243B35] text-xs font-bold flex items-center gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#345348] shrink-0" />
                <span>{successMsg}</span>
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="Ananya Roy"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                  />
                </div>
              </div>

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
                <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="At least 6 characters"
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

              <div>
                <label className="text-xs font-semibold text-[#252B28] block mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#858C87] absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type="password"
                    required
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-sm text-[#252B28] placeholder-[#858C87]/70 focus:outline-none focus:border-[#345348] focus:ring-1 focus:ring-[#345348] transition shadow-minimal-xs"
                  />
                </div>
              </div>

              {/* Agree to terms */}
              <div className="py-1">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#858C87] select-none">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={e => setAgreeTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-[#E9EBE6] text-[#345348] focus:ring-[#345348] cursor-pointer"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/" className="text-[#345348] underline font-semibold">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/" className="text-[#345348] underline font-semibold">
                      Privacy Policy
                    </Link>
                  </span>
                </label>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#345348] hover:bg-[#243B35] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-minimal-xs active:scale-[0.97] mt-2"
              >
                <span>{loading ? 'Creating account...' : 'Create Resident Account'}</span>
                <ArrowRight className="w-4 h-4 text-white/80" />
              </button>
            </form>

            {/* Divider */}
            <div className="my-6 flex items-center">
              <div className="h-[1px] bg-[#E9EBE6] flex-1" />
              <span className="text-[10px] font-semibold text-[#858C87] uppercase tracking-wider px-3">
                Secure Supabase Auth
              </span>
              <div className="h-[1px] bg-[#E9EBE6] flex-1" />
            </div>

            {/* Sign In Link */}
            <div className="p-3.5 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] text-center">
              <p className="text-xs text-[#858C87]">
                Already registered?{' '}
                <Link to="/login" className="text-[#345348] font-bold hover:underline ml-1">
                  Sign in here &rarr;
                </Link>
              </p>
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

export default SignupPage;
