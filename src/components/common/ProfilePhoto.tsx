import React, { useState } from 'react';

interface ProfilePhotoProps {
  src?: string | null;
  name: string;
  className?: string;
  eager?: boolean;
}

/** Profile image that falls back to initials when the URL is missing or fails to load. */
export const ProfilePhoto: React.FC<ProfilePhotoProps> = ({ src, name, className = '', eager = false }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase();
    return (
      <div
        role="img"
        aria-label={name}
        className={`flex items-center justify-center bg-[#DCE7DC] font-serif text-[#345348] ${className}`}
      >
        {initials || '?'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`object-cover ${className}`}
    />
  );
};

export default ProfilePhoto;
