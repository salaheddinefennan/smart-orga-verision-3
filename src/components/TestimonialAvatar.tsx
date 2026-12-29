import { useEffect, useState } from 'react';

const AVATAR_TONES = [
  'bg-[#EDF3F7] text-[#2D73A5]',
  'bg-[#ECFDF5] text-[#109E61]',
  'bg-[#FEF3C7] text-[#B45309]',
  'bg-[#F3E8FF] text-[#7E22CE]',
];

interface TestimonialAvatarProps {
  name: string;
  photoUrl?: string | null;
  colorSeed?: number;
  sizeClass?: string;
  textClass?: string;
  className?: string;
}

export function getAuthorInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'SO'
  );
}

export function TestimonialAvatar({
  name,
  photoUrl,
  colorSeed = 0,
  sizeClass = 'w-11 h-11',
  textClass = 'text-[13px]',
  className = '',
}: TestimonialAvatarProps) {
  const cleanUrl = (photoUrl ?? '').trim();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [cleanUrl]);

  const toneClass = AVATAR_TONES[Math.abs(colorSeed) % AVATAR_TONES.length];

  if (cleanUrl && !failed) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden shrink-0 bg-slate-100 ring-1 ring-slate-200/70 ${className}`}
      >
        <img
          src={cleanUrl}
          alt={`Photo de ${name || 'client'}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full font-display font-bold ${textClass} flex items-center justify-center shrink-0 ${toneClass} ${className}`}
      aria-label={name || 'Client'}
    >
      {getAuthorInitials(name)}
    </div>
  );
}
