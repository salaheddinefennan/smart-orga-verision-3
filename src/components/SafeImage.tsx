import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  fallbackTitle?: string;
}

const LOCAL_BUNDLED_JPG_RE = /^\/src\/assets\/images\/([a-zA-Z0-9_-]+)\.jpg$/;

export function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority = 'auto',
  fallbackTitle,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-[#1E3A5F] to-[#109E61]/80 text-white p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-8 h-8 opacity-80 mb-2" />
        <span className="text-xs font-medium opacity-90 line-clamp-2 max-w-[18ch]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  // Sert automatiquement la variante WebP optimisée pour les images locales intégrées,
  // tout en conservant le JPG d'origine comme repli pour les lignes Supabase existantes.
  const localMatch = src.match(LOCAL_BUNDLED_JPG_RE);
  if (localMatch) {
    const webpSrc = `/src/assets/images/${localMatch[1]}.webp`;
    return (
      <picture className="contents">
        <source srcSet={webpSrc} type="image/webp" />
        <img
          src={src}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding={loading === 'eager' ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={className}
        />
      </picture>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding={loading === 'eager' ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
