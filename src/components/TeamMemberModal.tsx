import { useEffect, useState } from 'react';
import { Instagram, X } from 'lucide-react';
import { SafeImage } from './SafeImage';
import type { TeamMember } from '../types/travel';
import { sanitizeHref } from '../utils/format';

const AVATAR_PALETTES = [
  'bg-[#2D73A5] text-white',
  'bg-[#109E61] text-white',
  'bg-[#5B6B9E] text-white',
  'bg-[#C07A3E] text-white',
  'bg-[#3E7C78] text-white',
  'bg-[#7B5EA7] text-white',
];

export function getMemberInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getAvatarColorClass(name: string, seed?: number): string {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return AVATAR_PALETTES[Math.abs(seed) % AVATAR_PALETTES.length];
  }
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export function getSafeExternalInstagramUrl(raw: string | undefined | null): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const sanitized = sanitizeHref(trimmed);
  if (sanitized.startsWith('https://') || sanitized.startsWith('http://')) {
    return sanitized;
  }
  return '';
}

interface TeamMemberAvatarProps {
  member: Pick<TeamMember, 'id' | 'name' | 'photo_url'>;
  sizeClass: string;
  textClass?: string;
  className?: string;
  colorSeed?: number;
}

export function TeamMemberAvatar({
  member,
  sizeClass,
  textClass = 'text-lg',
  className = '',
  colorSeed,
}: TeamMemberAvatarProps) {
  const hasPhoto = Boolean(member.photo_url && member.photo_url.trim());
  if (hasPhoto) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden shrink-0 bg-slate-100 ${className}`}
      >
        <SafeImage
          src={member.photo_url}
          alt={member.name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full shrink-0 flex items-center justify-center font-display font-bold tracking-wide select-none ${getAvatarColorClass(
        member.name,
        colorSeed ?? member.id
      )} ${textClass} ${className}`}
      aria-label={member.name}
    >
      {getMemberInitials(member.name)}
    </div>
  );
}

interface TeamMemberModalProps {
  member: TeamMember | null;
  onClose: () => void;
}

export function TeamMemberModal({ member, onClose }: TeamMemberModalProps) {
  const [renderedMember, setRenderedMember] = useState<TeamMember | null>(member);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (member) {
      setRenderedMember(member);
      const raf = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setRenderedMember(null);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [member]);

  useEffect(() => {
    if (!member) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [member, onClose]);

  if (!renderedMember) return null;

  const igHref = getSafeExternalInstagramUrl(renderedMember.instagram_url);
  const fullDescription = (renderedMember.full_bio || '').trim() || renderedMember.bio;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 transition-opacity duration-200 ease-out ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-member-modal-title"
    >
      {/* Arrière-plan flouté et assombri */}
      <div
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Fenêtre modale centrée */}
      <div
        className={`relative z-10 w-full max-w-[440px] rounded-[24px] bg-white shadow-[0_24px_64px_-16px_rgba(15,23,42,0.35)] overflow-hidden transition-all duration-200 ease-out ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-3'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bandeau décoratif supérieur avec ligne pointillée de voyage */}
        <div className="relative h-[108px] bg-gradient-to-b from-[#EDF6FB] to-[#F3F8FC] overflow-hidden">
          <svg
            viewBox="0 0 440 108"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M -10 48 C 90 18, 175 64, 280 34 C 318 24, 332 42, 316 54 C 300 66, 286 50, 304 38 C 336 16, 396 36, 450 56"
              fill="none"
              stroke="#C8DFEE"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
          </svg>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white hover:bg-slate-50 border border-slate-200/70 shadow-[0_2px_8px_rgba(15,23,42,0.08)] text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Photo circulaire chevauchant le bandeau */}
        <div className="relative z-10 -mt-[58px] flex justify-center">
          <TeamMemberAvatar
            member={renderedMember}
            sizeClass="w-[116px] h-[116px]"
            textClass="text-3xl"
            className="ring-4 ring-white shadow-[0_10px_24px_-8px_rgba(15,23,42,0.22)]"
          />
        </div>

        {/* Informations du membre */}
        <div className="px-7 sm:px-9 pt-5 pb-9 text-center max-h-[60vh] overflow-y-auto">
          <h3
            id="team-member-modal-title"
            className="font-display font-extrabold text-[22px] leading-tight tracking-[-0.015em] text-[#0F172B]"
          >
            {renderedMember.name}
          </h3>
          <p className="mt-1 text-[13.5px] font-semibold text-[#2D73A5]">
            {renderedMember.role}
          </p>

          {igHref ? (
            <div className="mt-4">
              <a
                href={igHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-slate-200 bg-white hover:bg-pink-50/70 hover:border-pink-200 text-[13px] font-semibold text-slate-700 hover:text-pink-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors"
              >
                <Instagram className="w-4 h-4 text-pink-500" />
                <span>Instagram</span>
              </a>
            </div>
          ) : (
            <div className="mt-4">
              <span
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-slate-200/80 bg-slate-50 text-[13px] font-medium text-slate-400 cursor-not-allowed select-none"
                title="Lien Instagram non renseigné"
              >
                <Instagram className="w-4 h-4 text-slate-300" />
                <span>Instagram</span>
              </span>
            </div>
          )}

          <div className="w-12 h-px bg-slate-200 mx-auto my-5" />

          {fullDescription ? (
            <p className="text-[14.5px] text-slate-600 leading-[1.68] whitespace-pre-line">
              {fullDescription}
            </p>
          ) : (
            <p className="text-sm text-slate-400 italic">
              Aucune description renseignée pour ce membre.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
