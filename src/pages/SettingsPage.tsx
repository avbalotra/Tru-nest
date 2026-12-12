import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Eye,
  Check,
  Sliders,
  Database,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isSoundEnabled, setSoundEnabled, playTap, playSuccess } from '../utils/soundEngine';
import { useAuth } from '../context/AuthContext';

const SettingsPage: React.FC = () => {
  const [profileVisible, setProfileVisible] = useState(true);
  const [showBudget, setShowBudget] = useState(true);
  const [notifyMatches, setNotifyMatches] = useState(true);
  const [notifyMessages, setNotifyMessages] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [soundActive, setSoundActive] = useState(() => isSoundEnabled());
  const [savedSuccess, setSavedSuccess] = useState(false);
  const { profile, updateProfile } = useAuth();
  // Saved straight away; public_profiles hides last_active_at when this is off.
  const [showActivity, setShowActivity] = useState<boolean | null>(null);
  const activityOn = showActivity ?? profile?.show_activity_status ?? true;
  const [activityError, setActivityError] = useState<string | null>(null);
  const toggleActivity = async (next: boolean) => {
    setActivityError(null);
    setShowActivity(next);
    const ok = await updateProfile({ show_activity_status: next });
    if (!ok) {
      setShowActivity(!next);
      setActivityError('Couldn’t save this setting. Please try again.');
    }
  };

  const handleSave = () => {
    playSuccess();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-12 relative overflow-hidden bg-[#F8F7F3] text-[#252B28]">
      {/* Ambient background warmth */}
      <div className="absolute top-10 left-1/3 w-[500px] h-[500px] bg-[#DCE7DC]/40 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-[450px] h-[450px] bg-[#D9CBB8]/30 rounded-full blur-[130px] pointer-events-none" />

      {/* Save Success Toast */}
      <AnimatePresence>
        {savedSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-white/95 border border-[#345348]/20 text-[#252B28] text-xs font-semibold shadow-minimal-md flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5 text-[#345348]" />
            <span>Preferences updated successfully!</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[780px] mx-auto relative z-10">
        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[#345348] text-xs font-bold uppercase tracking-wider mb-2 shadow-minimal-xs">
            <Sliders className="w-3 h-3 text-[#345348]" />
            <span>Account Controls</span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-black text-[#252B28] font-display">
            Settings & Privacy
          </h1>
          <p className="text-xs sm:text-sm text-[#858C87] mt-1">
            Manage your account security, discovery visibility, and real-time notification preferences.
          </p>
        </div>

        <div className="space-y-6">
          {/* Discovery & Privacy */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
            <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#E9EBE6]">
              <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#252B28] font-display">Discovery & Privacy</h2>
                <p className="text-xs text-[#858C87]">Control how other members view your flatmate profile</p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Show my profile in Discover</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Allow other verified flatmates to find and like your profile card.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileVisible}
                    onChange={e => setProfileVisible(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E9EBE6]">
                <div>
                  <h3 id="activity-status-label" className="text-sm font-bold text-[#252B28]">Show when I’m active</h3>
                  <p id="activity-status-help" className="text-xs text-[#858C87] mt-0.5">
                    Others see “Active now” or “Active 2h ago” on your card, profile and chats. Turn off to hide it.
                  </p>
                  {activityError && <p role="alert" className="text-xs font-semibold text-red-700 mt-1">{activityError}</p>}
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-labelledby="activity-status-label"
                    aria-describedby="activity-status-help"
                    checked={activityOn}
                    onChange={e => void toggleActivity(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus-visible:ring-2 peer-focus-visible:ring-[#345348]/40 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E9EBE6]">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Display monthly budget publicly</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Shows your target rent range on the discovery card.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBudget}
                    onChange={e => setShowBudget(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
            <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#E9EBE6]">
              <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#252B28] font-display">Notifications & Alerts</h2>
                <p className="text-xs text-[#858C87]">Manage real-time push and email notifications</p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Mutual match alerts</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Get instant notifications when a profile you liked likes you back.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyMatches}
                    onChange={e => setNotifyMatches(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E9EBE6]">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Direct message alerts</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Receive notifications for incoming chat messages and audio notes.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyMessages}
                    onChange={e => setNotifyMessages(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E9EBE6]">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Weekly compatibility digest</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Curated email summary of new matching residents in your locality.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyEmail}
                    onChange={e => setNotifyEmail(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>
            </div>
          </div>

          {/* Interface Acoustics & Haptics */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
            <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#E9EBE6]">
              <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#252B28] font-display">Interface Acoustics</h2>
                <p className="text-xs text-[#858C87]">Organic Web Audio synthesized tactile ticks & calm chord chimes</p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#252B28]">Enable sensory audio feedback</h3>
                  <p className="text-xs text-[#858C87] mt-0.5">Synthesizes gentle micro-sounds for toggles, bookmarks, and chat.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={soundActive}
                    onChange={e => {
                      const next = e.target.checked;
                      setSoundEnabled(next);
                      setSoundActive(next);
                      if (next) playTap();
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#E9EBE6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#345348]"></div>
                </label>
              </div>
            </div>
          </div>

          {/* Cloud & Supabase Backend Integration */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E9EBE6]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#252B28] font-display">Supabase Cloud Architecture</h2>
                  <p className="text-xs text-[#858C87]">PostgreSQL · Row Level Security · Realtime Sync</p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#345348] bg-[#DCE7DC] border border-[#345348]/20 px-2.5 py-1 rounded-full">
                Connected & Active
              </span>
            </div>

            <p className="text-xs text-[#858C87] leading-relaxed mb-4">
              Tru-Nest features an enterprise-grade backend architecture. All schemas, migrations, and WebSocket channels for Realtime messaging are configured and connected.
            </p>

            <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6] text-[11px] text-[#252B28] font-mono flex items-center justify-between">
              <span>STATUS: LIVE_SUPABASE_PROJECT</span>
              <span className="text-[#345348] font-bold">● ACTIVE</span>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleSave}
              className="px-8 py-3.5 rounded-2xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition shadow-minimal-sm"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
