import React, { useEffect, useState } from 'react';
import { formatLastActive, isActiveNow } from '../../utils/lastActive';

/** "Active now" (green dot) or "Active 2h ago". Renders nothing when hidden or unknown. */
export const ActiveStatus: React.FC<{ lastActiveAt?: string | null; className?: string; tone?: 'light' | 'dark' }> = ({
  lastActiveAt,
  className = '',
  tone = 'light',
}) => {
  // Re-render every minute so "Active now" ages.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!lastActiveAt) return;
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, [lastActiveAt]);

  const label = formatLastActive(lastActiveAt, now);
  if (!label) return null;
  const live = isActiveNow(lastActiveAt, now);
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
        tone === 'dark' ? 'text-white/90' : 'text-[#5A6560]'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${live ? 'bg-[#3FA266]' : tone === 'dark' ? 'bg-white/50' : 'bg-[#B9BFB9]'}`}
      />
      {label}
    </span>
  );
};

export default ActiveStatus;
