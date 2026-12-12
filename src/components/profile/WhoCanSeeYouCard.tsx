import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFaceVerification } from '../../context/FaceVerificationContext';

interface Props {
  /** Opens the photo editor on this page. */
  onEditPhotos: () => void;
  /** Opens the details editor on this page. */
  onEditDetails: () => void;
}

/**
 * The same rules get_discover_feed uses to show a real person to others:
 * onboarding finished, really face verified, all 6 photos, and a city.
 */
export const WhoCanSeeYouCard: React.FC<Props> = ({ onEditPhotos, onEditDetails }) => {
  const { profile, isOnboarded } = useAuth();
  const { isVerified, isDemoPreview, status, openVerification } = useFaceVerification();
  if (!profile) return null;

  const saved = profile.photo_urls?.length ? profile.photo_urls : profile.photos || [];
  const photoCount = saved.filter(Boolean).length;
  const city = (profile.city || '').trim();

  const items: { done: boolean; label: string; hint: string; action?: React.ReactNode }[] = [
    {
      done: isOnboarded,
      label: 'Profile set up',
      hint: isOnboarded ? 'All 3 onboarding steps done.' : 'Finish the 3 onboarding steps.',
      action: !isOnboarded && <Link to="/onboarding" className={linkClass}>Finish setup</Link>,
    },
    {
      done: isVerified,
      label: 'Real face scan',
      hint: isVerified
        ? 'Your live scan matched your main photo.'
        : status === 'manual_review'
        ? 'A person is reviewing your scan.'
        : isDemoPreview
        ? 'You only did the demo preview, which real people can’t see.'
        : 'Not done yet.',
      action: !isVerified && status !== 'manual_review' && (
        <button type="button" onClick={() => openVerification('profile')} className={linkClass}>
          Do the real scan
        </button>
      ),
    },
    {
      done: photoCount >= 6,
      label: 'All 6 photos',
      hint: photoCount >= 6 ? '6 of 6 uploaded.' : `${photoCount} of 6 uploaded.`,
      action: photoCount < 6 && (
        <button type="button" onClick={onEditPhotos} className={linkClass}>
          Add photos
        </button>
      ),
    },
    {
      done: Boolean(city),
      label: 'City',
      hint: city ? `People looking in ${city} can see you.` : 'Set the city you’re looking in.',
      action: !city && (
        <button type="button" onClick={onEditDetails} className={linkClass}>
          Set city
        </button>
      ),
    },
  ];
  const visible = items.every(i => i.done);

  return (
    <section aria-labelledby="who-can-see-you" className="bg-white rounded-3xl p-5 border border-[#E9EBE6] shadow-minimal-xs">
      <div className="flex items-center gap-2.5 mb-3">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${visible ? 'bg-[#DCE7DC] text-[#345348]' : 'bg-amber-50 text-amber-700'}`}>
          {visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </div>
        <div>
          <h3 id="who-can-see-you" className="text-sm font-bold text-[#243B35]">Who can see you</h3>
          <p className="text-[11px] text-[#5A6560]">
            {visible
              ? `Real people in ${city} can find you in Flatmates.`
              : 'Real people can’t see you yet. Finish these to appear in Flatmates.'}
          </p>
        </div>
      </div>
      <ul className="space-y-2.5 border-t border-[#E9EBE6] pt-3">
        {items.map(item => (
          <li key={item.label} className="flex items-start gap-2.5">
            {item.done ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#345348]" aria-label="Done" />
            ) : (
              <Circle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-label="Missing" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#14221E]">{item.label}</p>
              <p className="text-[11px] text-[#5A6560]">{item.hint}</p>
            </div>
            {item.action}
          </li>
        ))}
      </ul>
    </section>
  );
};

const linkClass =
  'shrink-0 text-[11px] font-bold text-[#345348] underline underline-offset-2 hover:text-[#253D35] min-h-[32px] px-1';

export default WhoCanSeeYouCard;
