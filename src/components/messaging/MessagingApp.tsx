import React, { useState, useEffect, useCallback } from 'react';
import { onResume } from '../../lib/realtime';
import ActiveStatus from '../common/ActiveStatus';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  ShieldCheck,
  MapPin,
  Check,
  ChevronLeft,
  MessageCircle,
  MoreVertical,
  ArrowUpRight,
  User,
  Loader2,
  Inbox,
  Sparkles,
  X,
  Flag,
  Ban,
  Volume2,
  VolumeX,
  Users,
  FileCheck2,
  FileText,
  Scale,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ChatError,
  messagingService,
  type ConversationSummary,
} from '../../services/messagingService';
import { profileService, type ProfileRow, type LifestyleRow } from '../../services/profileService';
import { matchingService } from '../../services/matchingService';
import { squadService, type SquadRow } from '../../services/squadService';
import {
  leaseService,
  type LeaseAgreementRow,
} from '../../services/leaseService';
import { LeaveLicenseGeneratorModal } from '../monetization/LeaveLicenseGeneratorModal';
import { useUnreadTotal } from '../../context/UnreadContext';
import { useVisualViewport } from '../../hooks/useVisualViewport';
import { UNREAD_REFRESH_EVENT } from '../../utils/unreadEvents';
import { invalidateCache } from '../../utils/queryCache';
import { CHAT_DEAL_TOOLS } from '../../config/features';
import { isSampleId } from '../../data/sampleData';
import ChatThread from './ChatThread';
import DemoTag from '../common/DemoTag';
import ProfilePhoto from '../common/ProfilePhoto';
import { TrustBadgeStrip } from '../TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../../services/faceVerificationService';
import {
  playMatchChime,
  playSuccess,
  isSoundEnabled,
  setSoundEnabled,
  playTap,
} from '../../utils/soundEngine';
import DatePicker, { isoDate } from '../common/DatePicker';

interface MessagingAppProps {
  initialContactId?: string;
}

export const MessagingApp: React.FC<MessagingAppProps> = ({ initialContactId }) => {
  const navigate = useNavigate();
  const { id: routeParamId } = useParams<{ id: string }>();
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();

  // Conversations state
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  // Active Partner Profile Details for Drawer
  const [activePartnerProfile, setActivePartnerProfile] = useState<ProfileRow | null>(null);
  const [activePartnerLifestyle, setActivePartnerLifestyle] = useState<LifestyleRow | null>(null);
  const [showRightDrawer, setShowRightDrawer] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1200 : true;
  });

  // Overflow actions menu
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Web Audio sound effects state
  const [soundEnabled, setSoundEnabledState] = useState(() => isSoundEnabled());

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundEnabledState(next);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [openError, setOpenError] = useState<string | null>(null);
  const { unreadTotal } = useUnreadTotal();
  useVisualViewport();

  // Co-Applicant Squad state with active partner
  const [partnerSquad, setPartnerSquad] = useState<SquadRow | null>(null);
  const [loadingSquad, setLoadingSquad] = useState(false);

  // In-Chat Dealbreaker & Lease Agreements state
  const [agreements, setAgreements] = useState<LeaseAgreementRow[]>([]);
  const [loadingAgreements, setLoadingAgreements] = useState(false);
  const [isProposeModalOpen, setIsProposeModalOpen] = useState(false);
  const [draftModalAgreement, setDraftModalAgreement] = useState<LeaseAgreementRow | null>(null);
  const [isLeaveLicenseOpen, setIsLeaveLicenseOpen] = useState(false);
  const [targetAgreementForLegal, setTargetAgreementForLegal] = useState<LeaseAgreementRow | null>(null);

  // Proposal form state
  const [proposeRentShare, setProposeRentShare] = useState<number>(18000);
  const [proposeDepositShare, setProposeDepositShare] = useState<number>(36000);
  const [proposeUtilitySplit, setProposeUtilitySplit] = useState<string>('Equal 50/50');
  const [proposeGuestPolicy, setProposeGuestPolicy] = useState<string>('Chill with heads-up');
  const [proposeNoticePeriod, setProposeNoticePeriod] = useState<number>(6);
  const [proposeMoveInDate, setProposeMoveInDate] = useState('2026-12-01');
  const [proposeHouseRules, setProposeHouseRules] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  const userId = user?.id;

  // 1. Inbox. Refreshes keep the current list on screen.
  const loadConversations = useCallback(
    async () => {
      if (!userId) {
        setLoadingConversations(false);
        return [];
      }
      invalidateCache('conversations:');
      const data = await messagingService.getConversations(userId);
      setConversations(data);
      setLoadingConversations(false);
      return data;
    },
    [userId]
  );

  useEffect(() => {
    void loadConversations();
    const refresh = () => void loadConversations();
    window.addEventListener(UNREAD_REFRESH_EVENT, refresh);
    const stopResume = onResume(refresh); // catch up after the tab sleeps or the network drops
    return () => {
      stopResume();
      window.removeEventListener(UNREAD_REFRESH_EVENT, refresh);
    };
  }, [loadConversations, unreadTotal]);

  // 2. Open the chat in the URL: a conversation ID, or a profile ID to message.
  const targetId = routeParamId || initialContactId;
  const knownConvId = conversations.find(c => c.id === targetId || c.partnerProfile.id === targetId)?.id;
  useEffect(() => {
    setOpenError(null);
    if (!targetId || !userId) {
      setActiveConvId(null);
      return;
    }
    if (knownConvId) {
      setActiveConvId(knownConvId);
      return;
    }
    setActiveConvId(null);
    if (loadingConversations) return;

    let isMounted = true;
    (async () => {
      try {
        const convId = await messagingService.getOrCreateConversation(userId, targetId);
        if (!isMounted) return;
        const list = await loadConversations();
        if (!isMounted) return;
        if (list.some(c => c.id === convId)) setActiveConvId(convId);
        else setOpenError("Couldn't load this chat. Check your connection and try again.");
      } catch (err) {
        if (isMounted) setOpenError(err instanceof ChatError ? err.message : "Couldn't open this chat.");
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [targetId, knownConvId, userId, loadingConversations, loadConversations]);

  const activeSummary = conversations.find(c => c.id === activeConvId);
  const activePartnerId = activeSummary?.partnerProfile.id;
  const dealToolsOn = CHAT_DEAL_TOOLS && !isSampleId(activePartnerId);

  // 3. Partner's profile and lifestyle for the header, openers and side panel
  useEffect(() => {
    setActivePartnerProfile(null);
    setActivePartnerLifestyle(null);
    setShowActionsMenu(false);
    if (!activePartnerId) return;

    let isMounted = true;
    Promise.all([profileService.getProfile(activePartnerId), profileService.getLifestyle(activePartnerId)])
      .then(([prof, life]) => {
        if (!isMounted) return;
        setActivePartnerProfile(prof);
        setActivePartnerLifestyle(life);
      })
      .catch(err => console.error('Error loading chat partner:', err));
    return () => {
      isMounted = false;
    };
  }, [activePartnerId]);

  // 3b. Load Squad status with active partner
  const loadPartnerSquad = useCallback(async () => {
    if (!dealToolsOn || !user || !activeSummary) {
      setPartnerSquad(null);
      return;
    }
    setLoadingSquad(true);
    try {
      const sq = await squadService.getSquadBetween(user.id, activeSummary.partnerProfile.id);
      setPartnerSquad(sq);
    } catch (err) {
      console.error('Error loading squad:', err);
    } finally {
      setLoadingSquad(false);
    }
  }, [dealToolsOn, user, activeSummary]);

  useEffect(() => {
    loadPartnerSquad();
  }, [loadPartnerSquad]);

  // 3c. Load Co-Living Dealbreaker agreements between users
  const loadAgreements = useCallback(async () => {
    if (!dealToolsOn || !user || !activeConvId) {
      setAgreements([]);
      return;
    }
    setLoadingAgreements(true);
    try {
      const data = await leaseService.getAgreements(activeConvId);
      setAgreements(data);
    } catch (err) {
      console.error('Error loading agreements:', err);
      setAgreements([]);
    } finally {
      setLoadingAgreements(false);
    }
  }, [dealToolsOn, user, activeConvId]);

  useEffect(() => {
    loadAgreements();

    if (!dealToolsOn || !activeConvId) return;
    const unsubscribe = leaseService.subscribeToAgreements(activeConvId, () => {
      loadAgreements();
    });

    return () => {
      unsubscribe();
    };
  }, [dealToolsOn, loadAgreements, activeConvId]);

  const handleInviteSquad = async () => {
    if (!user || !activeSummary) return;
    try {
      const res = await squadService.inviteToSquad(
        user.id,
        activeSummary.partnerProfile.id,
        activeSummary.partnerProfile.locality
      );
      if (res.success && res.squad) {
        setPartnerSquad(res.squad);
        setToastMessage(`Squad Up invitation sent to ${activeSummary.partnerProfile.name}!`);
      } else {
        setToastMessage(res.error || 'Failed to send squad invite.');
      }
    } catch (err: unknown) {
      console.error('Error inviting to squad:', err);
      setToastMessage('Error sending squad invite.');
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleRespondSquad = async (accept: boolean) => {
    if (!partnerSquad) return;
    try {
      const ok = await squadService.respondToSquad(partnerSquad.id, accept);
      if (ok) {
        setPartnerSquad(prev => (prev ? { ...prev, status: accept ? 'active' : 'dissolved' } : null));
        setToastMessage(
          accept
            ? `Squad Up confirmed! Budgets combined with ${activeSummary?.partnerProfile.name}.`
            : 'Squad invitation declined.'
        );
      }
    } catch (err: unknown) {
      console.error('Error responding to squad:', err);
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDissolveSquad = async () => {
    if (!partnerSquad) return;
    try {
      const ok = await squadService.dissolveSquad(partnerSquad.id);
      if (ok) {
        setPartnerSquad(null);
        setToastMessage('Co-applicant squad dissolved.');
      }
    } catch (err: unknown) {
      console.error('Error dissolving squad:', err);
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Co-Living Dealbreaker Agreement Handlers
  const handleProposeAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeConvId) return;

    setSubmittingProposal(true);
    try {
      const res = await leaseService.proposeAgreement({
        conversation_id: activeConvId,
        proposer_id: user.id,
        monthly_rent_share: Number(proposeRentShare),
        deposit_share: Number(proposeDepositShare),
        utility_split: proposeUtilitySplit,
        guest_policy: proposeGuestPolicy,
        lock_in_months: Number(proposeNoticePeriod),
        move_in_date: proposeMoveInDate || null,
      });

      if (res) {
        playSuccess();
        setIsProposeModalOpen(false);
        setToastMessage('Dealbreaker proposal card sent to conversation!');
        // Post a notification message into chat
        await messagingService.sendMessage({
          conversation_id: activeConvId,
          sender_id: user.id,
          content: `📋 I have submitted a Co-Living Dealbreaker & Split Proposal (₹${Number(proposeRentShare).toLocaleString('en-IN')}/mo share). Please review the terms above!`,
        });
        await loadAgreements();
      } else {
        setToastMessage('Failed to submit agreement proposal.');
      }
    } catch (err: any) {
      console.error('Error proposing agreement:', err);
      setToastMessage(err.message || 'Error submitting proposal.');
    } finally {
      setSubmittingProposal(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const handleAcceptAgreement = async (agreementId: string) => {
    if (!user || !activeConvId) return;
    try {
      const ok = await leaseService.updateStatus(agreementId, 'accepted');
      if (ok) {
        playMatchChime();
        setToastMessage('Heads-of-terms accepted! Agreement is mutually locked.');
        await messagingService.sendMessage({
          conversation_id: activeConvId,
          sender_id: user.id,
          content: '✅ I have accepted the Co-Living Dealbreaker terms! Both parties are aligned.',
        });
        await loadAgreements();
      } else {
        setToastMessage('Failed to accept agreement terms.');
      }
    } catch (err) {
      console.error('Error accepting agreement:', err);
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDeclineAgreement = async (agreementId: string) => {
    if (!user) return;
    try {
      const ok = await leaseService.updateStatus(agreementId, 'declined');
      if (ok) {
        setToastMessage('Proposal terms declined.');
        await loadAgreements();
      }
    } catch (err) {
      console.error('Error declining agreement:', err);
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleActivateLivingOs = async (agreement: LeaseAgreementRow) => {
    if (!user || !activeSummary) return;
    playSuccess();
    try {
      const partnerId = activeSummary.partnerProfile.id;
      const targetLocality = activeSummary.partnerProfile.locality;
      const rentShare = Number(agreement.monthly_rent_share) || 20000;

      const squad = await squadService.ensureActiveSquad(
        user.id,
        partnerId,
        targetLocality,
        rentShare
      );

      navigate('/matches', {
        state: {
          scrollToLivingOs: true,
          prefillRent: rentShare,
          targetSquadId: squad?.id,
        },
      });
    } catch (err) {
      console.error('Error activating Living OS:', err);
      navigate('/matches', {
        state: {
          scrollToLivingOs: true,
          prefillRent: Number(agreement.monthly_rent_share) || 20000,
        },
      });
    }
  };
  const handleReportUser = async () => {
    setShowActionsMenu(false);
    if (!user || !activeSummary) return;
    const ok = await matchingService.reportResident(
      user.id,
      activeSummary.partnerProfile.id,
      'Inappropriate messaging or behavior',
      `Reported directly from chat conversation ${activeConvId}`
    );
    setToastMessage(ok ? 'Report sent to Tru-Nest Trust & Safety.' : "Couldn't send the report. Please try again.");
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleBlockUser = async () => {
    setShowActionsMenu(false);
    if (!user || !activeSummary) return;
    const { id, name } = activeSummary.partnerProfile;
    if (!window.confirm(`Block ${name}? Neither of you will be able to send messages.`)) return;

    if (await matchingService.blockResident(user.id, id)) {
      setToastMessage(`${name} is blocked.`);
      navigate('/messages');
      void loadConversations();
    } else {
      setToastMessage(`Couldn't block ${name}. Please try again.`);
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Chats opened but never used stay out of the list, except the open one and demo matches.
  const query = searchQuery.trim().toLowerCase();
  const listedConversations = conversations.filter(c => c.lastMessageText || c.isMatch || c.id === activeConvId);
  const filteredConversations = listedConversations.filter(
    c =>
      c.partnerProfile.name.toLowerCase().includes(query) ||
      c.partnerProfile.locality.toLowerCase().includes(query) ||
      c.lastMessageText?.toLowerCase().includes(query)
  );

  const compat = activePartnerProfile
    ? matchingService.calculateFromRows(myProfile, myLifestyle, activePartnerProfile, activePartnerLifestyle)
    : null;

  const inboxTime = (iso: string) => {
    const date = new Date(iso);
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
      : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-68px)] max-w-[1360px] sm:h-[calc(100dvh-80px)] overflow-hidden bg-[#F8F7F3] text-[#252B28] md:grid md:grid-cols-[300px_1fr] lg:grid-cols-[340px_1fr]">
      {toastMessage && (
        <div role="status" className="fixed left-1/2 top-20 z-[70] w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-[#243B35] px-4 py-2.5 text-sm font-semibold text-white shadow-minimal-lg">
          {toastMessage}
        </div>
      )}

      {/* LEFT PANE: inbox. On phones it shows only when no chat is open. */}
      <div
        data-testid="inbox"
        className={`h-full w-full shrink-0 flex-col overflow-hidden border-r border-[#E3E6E0] bg-white ${targetId ? 'hidden md:flex' : 'flex'}`}
      >
        <div className="border-b border-[#E9EBE6] p-4">
          <h1 className="mb-3 font-serif text-2xl text-[#243B35]">Messages</h1>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746F]" />
            <input
              type="search"
              aria-label="Search messages"
              placeholder="Search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#DDE1DA] bg-[#F8F7F3] pl-9 pr-3 text-base focus:border-[#345348] focus:bg-white focus:outline-none md:text-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pb-24 md:pb-0">
          {loadingConversations ? (
            <div className="space-y-3 p-3">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="flex items-center gap-3 p-2">
                  <div className="shimmer-mask h-12 w-12 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="shimmer-mask h-3 w-2/3 rounded-full" />
                    <div className="shimmer-mask h-2.5 w-full rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center">
              <Inbox className="mx-auto h-9 w-9 text-[#345348]" />
              <h2 className="mt-3 font-serif text-xl text-[#243B35]">{query ? 'No chats found' : 'No messages yet'}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#5A6560]">
                {query ? 'Try another name or area.' : 'Message anyone from their card, or match first.'}
              </p>
              {!query && (
                <Link to="/discover" className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#345348] px-5 text-sm font-bold text-white hover:bg-[#243B35]">
                  Find flatmates
                </Link>
              )}
            </div>
          ) : (
            filteredConversations.map(conv => (
              <button
                key={conv.id}
                type="button"
                onClick={() => navigate(`/messages/${conv.id}`)}
                aria-current={conv.id === activeConvId}
                className={`flex w-full items-center gap-3 border-b border-[#F0F1ED] px-4 py-3 text-left ${
                  conv.id === activeConvId ? 'bg-[#EEF3EC]' : 'hover:bg-[#F8F7F3]'
                }`}
              >
                <ProfilePhoto src={conv.partnerProfile.imageUrl} name={conv.partnerProfile.name} className="h-12 w-12 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`truncate text-[15px] ${conv.unreadCount ? 'font-bold' : 'font-semibold'}`}>{conv.partnerProfile.name}</span>
                    <DemoTag profileId={conv.partnerProfile.id} />
                    {conv.lastMessageText && conv.lastMessageAt && (
                      <span className="ml-auto shrink-0 text-xs text-[#6B746F]">{inboxTime(conv.lastMessageAt)}</span>
                    )}
                  </div>
                  <p className={`truncate text-sm ${conv.unreadCount ? 'font-semibold text-[#252B28]' : 'text-[#5A6560]'}`}>
                    {conv.lastMessageText || (conv.isMatch ? 'You matched. Say hello' : 'New chat')}
                  </p>
                </div>
                {conv.unreadCount > 0 && (
                  <span
                    aria-label={`${conv.unreadCount} unread`}
                    className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#345348] px-1.5 text-[11px] font-bold text-white"
                  >
                    {conv.unreadCount}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* RIGHT PANE: open chat. Full screen on phones, sized to stay above the keyboard. */}
      <div
        data-testid="thread"
        className={`min-w-0 overflow-hidden bg-[#F8F7F3] ${
          targetId
            ? 'fixed inset-x-0 top-[var(--vv-top,0px)] z-50 flex h-[var(--vv-height,100dvh)] md:relative md:top-auto md:z-auto md:h-full'
            : 'hidden h-full md:flex'
        }`}
      >
        {!activeConvId || !activeSummary ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            {targetId && !openError ? (
              <Loader2 className="h-7 w-7 animate-spin text-[#345348]" aria-label="Opening chat" />
            ) : (
              <>
                <MessageCircle className="h-10 w-10 text-[#345348]" />
                <h2 className="mt-3 font-serif text-2xl text-[#243B35]">{openError ? "This chat can't be opened" : 'Pick a chat'}</h2>
                <p className="mt-1 max-w-sm text-sm leading-relaxed text-[#5A6560]">
                  {openError || 'Choose someone from the list, or find new people to talk to.'}
                </p>
                <Link
                  to={openError ? '/messages' : '/discover'}
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#345348] px-5 text-sm font-bold text-white hover:bg-[#243B35]"
                >
                  {openError ? 'Back to messages' : 'Find flatmates'}
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="relative z-20 flex min-h-[64px] shrink-0 items-center gap-2 border-b border-[#E3E6E0] bg-white px-2 pt-[env(safe-area-inset-top,0px)] sm:px-4">
              <button
                type="button"
                onClick={() => navigate('/messages')}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-[#F4F5F1] md:hidden"
                aria-label="Back to messages"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <Link to={`/profile/${activeSummary.partnerProfile.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <ProfilePhoto src={activeSummary.partnerProfile.imageUrl} name={activeSummary.partnerProfile.name} eager className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-sans text-base font-bold text-[#1C221F]">{activeSummary.partnerProfile.name}</h2>
                    <DemoTag profileId={activeSummary.partnerProfile.id} />
                  </div>
                  <p className="truncate text-[13px] text-[#5A6560]">
                    {activePartnerProfile?.last_active_at && (
                      <>
                        <ActiveStatus lastActiveAt={activePartnerProfile.last_active_at} className="text-[12px]" />
                        {' · '}
                      </>
                    )}
                    {activeSummary.partnerProfile.locality}
                    {compat ? ` · ${compat.overall}% match` : ''}
                  </p>
                </div>
              </Link>

              {dealToolsOn && (!partnerSquad || partnerSquad.status === 'dissolved') && (
                <button
                  type="button"
                  onClick={handleInviteSquad}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#345348]/20 bg-[#DCE7DC] px-3 py-2 text-xs font-semibold text-[#345348]"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Squad Up</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowRightDrawer(prev => !prev)}
                className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DDE1DA] px-3 text-[13px] font-semibold text-[#345348] hover:bg-[#F4F5F1] lg:flex"
              >
                <Sparkles className="h-4 w-4" /> {showRightDrawer ? 'Hide details' : 'Show details'}
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className="hidden h-11 w-11 items-center justify-center rounded-xl text-[#5A6560] hover:bg-[#F4F5F1] sm:flex"
                aria-label={soundEnabled ? 'Mute chat sounds' : 'Turn on chat sounds'}
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowActionsMenu(open => !open)}
                  aria-expanded={showActionsMenu}
                  aria-label="Block or report"
                  title="Block or report"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A6560] hover:bg-[#F4F5F1]"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>
                {showActionsMenu && (
                  <div className="absolute right-0 top-full z-30 mt-1 w-52 rounded-2xl border border-[#E3E6E0] bg-white p-1.5 text-sm shadow-minimal-lg">
                    <Link to={`/profile/${activeSummary.partnerProfile.id}`} className="flex min-h-[44px] items-center gap-2 rounded-xl px-3 hover:bg-[#F8F7F3]">
                      <User className="h-4 w-4 text-[#345348]" /> View profile
                    </Link>
                    <button type="button" onClick={handleBlockUser} className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-[#9B3A2E] hover:bg-rose-50">
                      <Ban className="h-4 w-4" /> Block
                    </button>
                    <button type="button" onClick={handleReportUser} className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-[#9B3A2E] hover:bg-rose-50">
                      <Flag className="h-4 w-4" /> Report
                    </button>
                  </div>
                )}
              </div>
            </div>

            {dealToolsOn && (
              <>
            {/* Active Co-Applicant Squad Banner */}
            {partnerSquad && partnerSquad.status === 'active' && (
              <div className="bg-[#DCE7DC]/95 border-b border-[#345348]/20 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs z-10">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2 overflow-hidden">
                    <img
                      src={
                        myProfile?.image_url ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
                      }
                      alt="You"
                      className="inline-block h-7 w-7 rounded-full ring-2 ring-white object-cover"
                    />
                    <img
                      src={
                        activeSummary.partnerProfile.imageUrl ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
                      }
                      alt={activeSummary.partnerProfile.name}
                      className="inline-block h-7 w-7 rounded-full ring-2 ring-white object-cover"
                    />
                  </div>
                  <div>
                    <span className="font-bold text-[#243B35]">Active Co-Applicant Squad</span>
                    <span className="text-[#345348] ml-2 font-mono font-semibold">
                      Combined: ₹{(partnerSquad.combined_budget || 40000).toLocaleString('en-IN')}/mo
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Link
                    to={`/explore?maxRent=${partnerSquad.combined_budget || 40000}`}
                    className="px-3.5 py-1.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white font-semibold text-[11px] flex items-center gap-1.5 transition active:scale-[0.97] shadow-minimal-xs"
                  >
                    <span>Browse Homes Within Combined Budget</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#DCE7DC]" />
                  </Link>
                  <button
                    onClick={handleDissolveSquad}
                    className="text-[11px] text-[#5A6560] hover:text-rose-600 underline"
                  >
                    Dissolve
                  </button>
                </div>
              </div>
            )}

            {/* Pending Squad Invite Banner */}
            {partnerSquad && partnerSquad.status === 'pending' && (
              <div className="bg-[#FAF9F5] border-b border-[#252B28]/[0.08] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs z-10">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                    <Users className="w-3.5 h-3.5" />
                  </div>
                  {partnerSquad.creator_id === user?.id ? (
                    <span className="text-[#5A6560]">
                      Squad Invite Sent to {activeSummary.partnerProfile.name} · Combined Budget: ₹{(partnerSquad.combined_budget || 40000).toLocaleString('en-IN')}/mo
                    </span>
                  ) : (
                    <span className="font-semibold text-[#1C221F]">
                      {activeSummary.partnerProfile.name} invited you to Squad Up · Combined Budget: ₹{(partnerSquad.combined_budget || 40000).toLocaleString('en-IN')}/mo
                    </span>
                  )}
                </div>

                {partnerSquad.creator_id !== user?.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRespondSquad(true)}
                      className="px-3 py-1 rounded-full bg-[#345348] hover:bg-[#243B35] text-white font-semibold text-[11px] transition active:scale-[0.97]"
                    >
                      Accept Squad
                    </button>
                    <button
                      onClick={() => handleRespondSquad(false)}
                      className="px-2.5 py-1 rounded-full bg-white hover:bg-[#F4F5F1] text-[#5A6560] border border-[#252B28]/10 text-[11px] transition"
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleDissolveSquad}
                    className="text-[11px] text-[#5A6560] hover:text-rose-600 underline"
                  >
                    Cancel Invite
                  </button>
                )}
              </div>
            )}
              </>
            )}

            {userId && (
              <ChatThread
                key={activeConvId}
                userId={userId}
                conversationId={activeConvId}
                partnerId={activeSummary.partnerProfile.id}
                partnerName={activeSummary.partnerProfile.name}
                partnerProfile={activePartnerProfile}
                partnerLifestyle={activePartnerLifestyle}
                onActivity={() => void loadConversations()}
                composerTool={
                  dealToolsOn ? (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setIsProposeModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#DCE7DC] hover:bg-[#cde0cd] border border-[#345348]/20 text-[#345348] text-xs font-semibold shadow-minimal-xs transition-all active:scale-[0.97] shrink-0"
                title="Propose Co-Living Dealbreaker Agreement & Rent Split"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                <span className="hidden sm:inline">Split & Rules</span>
              </button>
                  ) : null
                }
                tools={
                  dealToolsOn ? (
                    <div className="space-y-4">
              {/* Structured Co-Living Dealbreaker Cards in Message Stream */}
              {agreements.map(agr => {
                const isProposer = agr.proposer_id === user?.id;
                const isAccepted = agr.status === 'accepted';
                const isDeclined = agr.status === 'declined';
                const isPending = agr.status === 'proposed';

                return (
                  <motion.div
                    key={agr.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-5 rounded-3xl border shadow-minimal-md max-w-lg mx-auto ${
                      isAccepted
                        ? 'bg-[#DCE7DC]/70 border-[#345348]/40'
                        : isDeclined
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-white border-[#252B28]/10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3 border-b border-[#252B28]/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#345348] text-white flex items-center justify-center shrink-0">
                          <FileCheck2 className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-serif font-bold text-sm text-[#1C221F] block">
                            Co-Living Dealbreaker Alignment
                          </span>
                          <span className="text-[10px] text-[#5A6560]">
                            {isProposer ? 'Proposed by You' : `Proposed by ${activeSummary.partnerProfile.name}`}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          isAccepted
                            ? 'bg-[#345348] text-white'
                            : isDeclined
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isAccepted ? 'Accepted' : isDeclined ? 'Declined' : 'Proposed'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs mb-3.5">
                      <div className="p-2.5 rounded-xl bg-[#F8F7F3] border border-[#252B28]/10">
                        <span className="text-[10px] uppercase font-bold text-[#5A6560] block">Monthly Rent Share</span>
                        <span className="font-bold text-[#1C221F] text-sm tabular-nums mt-0.5 block">
                          ₹{Number(agr.monthly_rent_share).toLocaleString('en-IN')}/mo
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F8F7F3] border border-[#252B28]/10">
                        <span className="text-[10px] uppercase font-bold text-[#5A6560] block">Security Deposit</span>
                        <span className="font-bold text-[#1C221F] text-sm tabular-nums mt-0.5 block">
                          ₹{Number(agr.deposit_share).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F8F7F3] border border-[#252B28]/10 col-span-2 sm:col-span-1">
                        <span className="text-[10px] uppercase font-bold text-[#5A6560] block">Utility Split</span>
                        <span className="font-bold text-[#345348] text-xs mt-0.5 block truncate">
                          {agr.utility_split}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-[#5A6560] mb-3.5 bg-[#F8F7F3] p-3 rounded-2xl border border-[#252B28]/10">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1C221F]">Guest Policy:</span>
                        <span>{agr.guest_policy}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1C221F]">Lock-in Period:</span>
                        <span>{agr.lock_in_months} month(s)</span>
                      </div>
                      {agr.move_in_date && (
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#1C221F]">Target Move-In:</span>
                          <span>{agr.move_in_date}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#252B28]/10">
                      {isAccepted ? (
                        <div className="flex flex-wrap items-center gap-2 w-full pt-1">
                          <button
                            type="button"
                            onClick={() => handleActivateLivingOs(agr)}
                            className="px-4 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold flex items-center gap-2 shadow-minimal-md transition active:scale-[0.97]"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" strokeWidth={1.8} />
                            <span>Activate Living OS & Deposit Shield →</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTap();
                              setDraftModalAgreement(agr);
                            }}
                            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#F4F5F1] text-[#252B28] text-xs font-semibold flex items-center gap-1.5 border border-[#252B28]/15 transition active:scale-95"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                            <span>Preview Lease Summary</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTap();
                              setTargetAgreementForLegal(agr);
                              setIsLeaveLicenseOpen(true);
                            }}
                            className="px-3.5 py-2 rounded-full bg-[#14221E] hover:bg-[#243B35] text-white text-xs font-bold flex items-center gap-1.5 shadow-minimal-xs transition active:scale-95"
                          >
                            <Scale className="w-3.5 h-3.5 text-[#DCE7DC]" strokeWidth={1.8} />
                            <span>Generate Maharashtra Leave & License (₹1,199)</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraftModalAgreement(agr);
                          }}
                          className="text-xs font-semibold text-[#5A6560] hover:text-[#345348] hover:underline flex items-center gap-1 active:scale-95"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View Draft Terms</span>
                        </button>
                      )}

                      {isPending && !isProposer && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              playTap();
                              setProposeRentShare(agr.monthly_rent_share);
                              setProposeDepositShare(agr.deposit_share);
                              setProposeUtilitySplit(agr.utility_split);
                              setProposeGuestPolicy(agr.guest_policy);
                              setProposeNoticePeriod(agr.lock_in_months);
                              if (agr.move_in_date) setProposeMoveInDate(agr.move_in_date);
                              setIsProposeModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F4F5F1] text-[#1C221F] border border-[#252B28]/15 text-xs font-semibold transition active:scale-95"
                          >
                            Counter
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAcceptAgreement(agr.id)}
                            className="px-4 py-1.5 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition shadow-minimal-xs active:scale-95 flex items-center gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Accept Terms</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
                    </div>
                  ) : null
                }
              />
            )}
          </div>
        )}
      {/* ========================================================= */}
      {/* RIGHT DRAWER: Profile & Compatibility Dossier (300px)     */}
      {/* ========================================================= */}
      {showRightDrawer && activeSummary && activePartnerProfile && (
        <div className="w-[300px] shrink-0 bg-white border-l border-[#E9EBE6] p-6 overflow-y-auto hidden lg:block">
          <div className="text-center pb-5 border-b border-[#E9EBE6]">
            <img
              src={
                (activePartnerProfile.photos && activePartnerProfile.photos[0]) ||
                activePartnerProfile.image_url ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
              }
              alt={activePartnerProfile.name}
              className="w-24 h-24 rounded-3xl object-cover mx-auto mb-3 border border-[#E9EBE6] shadow-minimal-sm"
            />
            <h3 className="text-lg font-serif font-bold text-[#243B35]">
              {activePartnerProfile.name}{activePartnerProfile.age ? `, ${activePartnerProfile.age}` : ''}
            </h3>
            <p className="text-xs text-[#858C87] mt-0.5">
              {activePartnerProfile.profession || 'Resident'} {activePartnerProfile.company ? `· ${activePartnerProfile.company}` : ''}
            </p>
            <p className="text-xs text-[#345348] font-semibold mt-1 flex items-center justify-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#345348]" />
              {activePartnerProfile.locality}, {activePartnerProfile.city}
            </p>
            <div className="flex justify-center mt-2.5">
              <TrustBadgeStrip
                faceVerified={isFaceVerifiedProfile(activePartnerProfile)}
                faceVerifiedAt={activePartnerProfile?.face_verified_at}
                verifiedInstitution={activePartnerProfile?.verified_institution}
                compact
              />
            </div>
          </div>

          {/* Compatibility Breakdown */}
          {compat && (
            <div className="py-4 border-b border-[#E9EBE6]">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-[#858C87]">Deterministic Fit</span>
                <span className="text-[#345348] font-bold">{compat.overall}%</span>
              </div>
              <div className="w-full bg-[#F4F5F1] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-[#345348] h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${compat.overall}%` }}
                />
              </div>
              <p className="text-[11px] text-[#858C87] mt-2 leading-relaxed">
                {compat.explanation}
              </p>
            </div>
          )}

          {/* Quick Living Habits */}
          <div className="py-4 space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[#858C87]">Budget range:</span>
              <span className="font-bold text-[#243B35]">₹{activePartnerProfile.budget.toLocaleString('en-IN')}/mo</span>
            </div>
            {activePartnerLifestyle && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#858C87]">Sleep schedule:</span>
                  <span className="font-semibold text-[#252B28]">{activePartnerLifestyle.sleep_schedule}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858C87]">Cleanliness standard:</span>
                  <span className="font-semibold text-[#252B28]">{activePartnerLifestyle.cleanliness}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858C87]">Dietary habit:</span>
                  <span className="font-semibold text-[#252B28]">{activePartnerLifestyle.food_preference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858C87]">Cooking routine:</span>
                  <span className="font-semibold text-[#252B28]">{activePartnerLifestyle.cooking}</span>
                </div>
              </>
            )}
          </div>

          <div className="pt-2">
            <Link
              to={`/profile/${activePartnerProfile.id}`}
              className="w-full py-2.5 bg-[#F8F7F3] hover:bg-[#F4F5F1] border border-[#E9EBE6] text-xs font-bold text-[#252B28] rounded-2xl flex items-center justify-center gap-1.5 transition"
            >
              <span>View Full Dossier</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
      </div>

      {dealToolsOn && (
        <>
      {/* ========================================================= */}
      {/* 1. PROPOSE DEALBREAKER & SPLIT MODAL                      */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isProposeModalOpen && activeSummary && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProposeModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden z-10 p-6 sm:p-8 text-[#1C221F]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#252B28]/10 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#1C221F]">
                      Propose Co-Living Terms
                    </h3>
                    <span className="text-[10px] text-[#5A6560]">
                      Align on rent, deposit, utilities, and house rules with {activeSummary.partnerProfile.name}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProposeModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleProposeAgreement} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Your Rent Share (₹)</label>
                    <input
                      type="number"
                      required
                      min={1000}
                      step={500}
                      value={proposeRentShare}
                      onChange={e => setProposeRentShare(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Your Deposit Share (₹)</label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={1000}
                      value={proposeDepositShare}
                      onChange={e => setProposeDepositShare(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Utility Split (Cook, Maid, Wi-Fi)</label>
                    <select
                      value={proposeUtilitySplit}
                      onChange={e => setProposeUtilitySplit(e.target.value)}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    >
                      <option value="Equal 50/50">Equal 50/50</option>
                      <option value="Proportional">Proportional</option>
                      <option value="Separate">Separate</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Lock-in Period</label>
                    <select
                      value={proposeNoticePeriod}
                      onChange={e => setProposeNoticePeriod(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    >
                      <option value={3}>3 months</option>
                      <option value={6}>6 months</option>
                      <option value={11}>11 months</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Guest & Curfew Policy</label>
                  <select
                    value={proposeGuestPolicy}
                    onChange={e => setProposeGuestPolicy(e.target.value)}
                    className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                  >
                    <option value="Chill with heads-up">Chill with heads-up</option>
                    <option value="Daytime guests only">Daytime guests only</option>
                    <option value="No overnight guests">No overnight guests</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Target Move-in Date</label>
                  <DatePicker
                    size="sm"
                    value={proposeMoveInDate}
                    onChange={setProposeMoveInDate}
                    placeholder="Pick a move-in date"
                    min={isoDate()}
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Additional House Rules / Dealbreakers</label>
                  <textarea
                    rows={2}
                    value={proposeHouseRules}
                    onChange={e => setProposeHouseRules(e.target.value)}
                    placeholder="e.g. Shared kitchen cleaning roster, quiet hours after 11 PM..."
                    className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F] resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#252B28]/10">
                  <button
                    type="button"
                    onClick={() => setIsProposeModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-[#5A6560] font-semibold hover:text-[#1C221F]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingProposal}
                    className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white font-bold shadow-minimal-xs transition disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submittingProposal ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending Proposal...</span>
                      </>
                    ) : (
                      <span>Submit Proposal Card</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 2. MAHARASHTRA LEAVE & LICENSE DRAFT MODAL                */}
      {/* ========================================================= */}
      <AnimatePresence>
        {draftModalAgreement && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDraftModalAgreement(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden z-10 p-6 sm:p-8 text-[#1C221F] max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#252B28]/10 shrink-0 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                    <Scale className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#1C221F]">
                      Maharashtra Leave & License Heads of Terms
                    </h3>
                    <span className="text-[10px] text-[#5A6560]">
                      Maharashtra Rent Control Act compliant draft guidelines
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDraftModalAgreement(null)}
                  className="p-1.5 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-2 font-mono text-xs bg-[#F8F7F3] p-4 rounded-2xl border border-[#252B28]/10 whitespace-pre-wrap text-[#252B28] leading-relaxed select-text">
                {leaseService.generateMaharashtraDraft(
                  draftModalAgreement,
                  myProfile?.name || 'Applicant A',
                  activeSummary?.partnerProfile.name || 'Applicant B'
                )}
              </div>

              <div className="pt-4 border-t border-[#252B28]/10 flex items-center justify-between shrink-0">
                <span className="text-[10px] text-[#858C87] max-w-sm">
                  Draft terms for mutual alignment. Final registration requires stamp duty execution under Maharashtra registration laws.
                </span>
                <button
                  type="button"
                  onClick={() => setDraftModalAgreement(null)}
                  className="px-5 py-2 bg-[#345348] text-white rounded-xl text-xs font-bold"
                >
                  Close Draft
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. OFFICIAL MAHARASHTRA LEAVE & LICENSE GENERATOR MODAL */}
      {targetAgreementForLegal && user && activeSummary && (
        <LeaveLicenseGeneratorModal
          isOpen={isLeaveLicenseOpen}
          onClose={() => setIsLeaveLicenseOpen(false)}
          creatorId={user.id}
          creatorName={myProfile?.name || 'Resident'}
          partnerName={activeSummary.partnerProfile.name}
          agreementId={targetAgreementForLegal.id}
          initialRent={Number(targetAgreementForLegal.monthly_rent_share) * 2 || 40000}
          initialDeposit={Number(targetAgreementForLegal.deposit_share) * 2 || 80000}
          initialLockInMonths={targetAgreementForLegal.lock_in_months || 6}
          initialLocality={activeSummary.partnerProfile.locality || 'Baner'}
          onDocumentCreated={() => {
            setToastMessage('Official Maharashtra Leave & License draft created!');
            setTimeout(() => setToastMessage(null), 3500);
          }}
        />
      )}
        </>
      )}
    </div>
  );
};

export default MessagingApp;
