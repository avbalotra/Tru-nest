import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Loader2, MapPin } from 'lucide-react';
import { matchingService } from '../../services/matchingService';
import { notificationService } from '../../services/notificationService';
import type { ProfileRow } from '../../services/profileService';
import { invalidateCache } from '../../utils/queryCache';
import { onResume } from '../../lib/realtime';
import ProfilePhoto from '../common/ProfilePhoto';
import ActiveStatus from '../common/ActiveStatus';
import { mainPhoto } from './deckTypes';

interface Props {
  userId: string;
  /** A like back made a mutual match: reload the matches list. */
  onMatched: (name: string) => void;
  onToast: (text: string) => void;
}

/**
 * Real people who liked me and that I haven't decided on. Liking back makes a
 * match; passing is silent (the other person is never told).
 */
export const LikesYouSection: React.FC<Props> = ({ userId, onMatched, onToast }) => {
  const [people, setPeople] = useState<{ profile: ProfileRow; likedAt: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    async (fresh = false) => {
      if (fresh) invalidateCache(`matches:likes-you:${userId}`);
      setPeople(await matchingService.getLikesYou(userId));
    },
    [userId]
  );

  useEffect(() => {
    void load();
    // A new "likes you" notification, or coming back to the tab: refresh the list.
    const unsubscribe = notificationService.subscribeToNotifications(
      userId,
      n => {
        if (n.type === 'like') void load(true);
      },
      () => void load(true)
    );
    const stopResume = onResume(() => void load(true));
    return () => {
      unsubscribe();
      stopResume();
    };
  }, [load, userId]);

  const decide = async (profile: ProfileRow, choice: 'like' | 'pass') => {
    if (busy) return;
    setBusy(profile.id);
    const ok =
      choice === 'like'
        ? await matchingService.likeUser(userId, profile.id).then(r => {
            if (r.success && r.isMutual) onMatched(profile.name);
            else if (r.success) onToast(`You liked ${profile.name}.`);
            return r.success;
          })
        : await matchingService.passUser(userId, profile.id);
    setBusy(null);
    if (!ok) {
      onToast('Couldn’t save that. Please try again.');
      return;
    }
    setPeople(prev => prev.filter(p => p.profile.id !== profile.id));
    invalidateCache(`matches:likes-you:${userId}`);
  };

  if (people.length === 0) return null;

  return (
    <section aria-labelledby="likes-you-title" className="mb-8">
      <div className="mb-3 flex items-center gap-2">
        <Heart className="h-4 w-4 text-[#B5523B]" aria-hidden="true" />
        <h2 id="likes-you-title" className="font-serif text-xl text-[#243B35]">
          Likes you
        </h2>
        <span className="rounded-full bg-[#FBE9E4] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#B5523B]">{people.length}</span>
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {people.map(({ profile }) => (
          <article
            key={profile.id}
            className="w-[220px] shrink-0 overflow-hidden rounded-[22px] border border-[#E9EBE6] bg-white shadow-minimal-xs"
          >
            <Link to={`/profile/${profile.id}?from=likes`} className="block">
              <ProfilePhoto src={mainPhoto(profile)} name={profile.name} className="h-40 w-full object-top text-4xl" />
              <div className="space-y-1 p-3 pb-2">
                <p className="truncate text-sm font-bold text-[#1C221F]">
                  {profile.name}
                  {profile.age ? `, ${profile.age}` : ''}
                </p>
                <p className="flex items-center gap-1 truncate text-[11px] text-[#5A6560]">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {profile.locality}
                </p>
                <ActiveStatus lastActiveAt={profile.last_active_at} />
              </div>
            </Link>
            <div className="grid grid-cols-2 gap-2 p-3 pt-1">
              <button
                type="button"
                onClick={() => decide(profile, 'pass')}
                disabled={busy !== null}
                className="min-h-[40px] rounded-xl border border-[#E9EBE6] bg-white text-xs font-bold text-[#14221E] hover:bg-[#F4F5F1] disabled:opacity-60"
              >
                Pass
              </button>
              <button
                type="button"
                onClick={() => decide(profile, 'like')}
                disabled={busy !== null}
                aria-label={`Like ${profile.name} back`}
                className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#345348] text-xs font-bold text-white hover:bg-[#253D35] disabled:opacity-60"
              >
                {busy === profile.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Heart className="h-3.5 w-3.5" />}
                Like back
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default LikesYouSection;
