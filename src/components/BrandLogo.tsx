import { OFFICIAL_LOGO_URL } from '../../shared/defaults';

interface BrandLogoProps {
  src?: string;
  alt: string;
  /** Hauteur souhaitée (ex: "h-14", "h-[60px] lg:h-[68px]"). */
  heightClassName?: string;
  /** Classes supplémentaires pour un logo personnalisé non officiel (horizontal, etc.). */
  customImgClassName?: string;
}

/**
 * Affiche le logo officiel Smart Orga en conservant strictement ses couleurs,
 * ses proportions et son fichier d'origine (seules les marges transparentes
 * externes vides du PNG sont masquées afin d'équilibrer son intégration).
 * Si un logo personnalisé différent est téléversé depuis le Dashboard, il est
 * affiché intégralement en object-contain.
 */
export function BrandLogo({
  src,
  alt,
  heightClassName = 'h-[54px] lg:h-[62px]',
  customImgClassName = 'h-10 lg:h-11 w-auto max-w-[175px] object-contain',
}: BrandLogoProps) {
  const effectiveSrc = (src ?? '').trim() || OFFICIAL_LOGO_URL;
  const isOfficial = effectiveSrc === OFFICIAL_LOGO_URL;

  if (!isOfficial) {
    return (
      <img
        src={effectiveSrc}
        alt={alt}
        className={customImgClassName}
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <span
      className={`relative block shrink-0 overflow-hidden aspect-[2080/3413] ${heightClassName}`}
    >
      <img
        src={effectiveSrc}
        alt={alt}
        className="absolute max-w-none w-[192.3077%] h-[132.4641%] -left-[39.4231%] -top-[8.6141%] select-none pointer-events-none"
        draggable={false}
      />
    </span>
  );
}
