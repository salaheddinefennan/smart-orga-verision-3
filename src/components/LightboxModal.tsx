import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { TripImage } from '../types/travel';
import { SafeImage } from './SafeImage';

interface LightboxModalProps {
  images: TripImage[];
  activeIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export function LightboxModal({
  images,
  activeIndex,
  isOpen,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
      }
      if (e.key === 'ArrowRight') {
        onChangeIndex((activeIndex + 1) % images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, images.length, onClose, onChangeIndex]);

  if (!isOpen || images.length === 0) return null;

  const current = images[activeIndex] ?? images[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Galerie photos en plein écran"
    >
      {/* En-tête compteur et fermeture */}
      <div className="flex items-center justify-between text-white">
        <span className="text-sm font-semibold tabular-nums bg-white/10 px-3 py-1 rounded-full">
          {activeIndex + 1} / {images.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Fermer la galerie"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Zone image principale */}
      <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
            className="absolute left-2 sm:left-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/75 text-white transition-colors"
            aria-label="Photo précédente"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <SafeImage
          src={current.url_large || current.url_card}
          alt={current.alt_text || 'Photo du séjour'}
          className="max-h-full max-w-full object-contain rounded-xl shadow-2xl"
        />

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
            className="absolute right-2 sm:right-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/75 text-white transition-colors"
            aria-label="Photo suivante"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Miniatures */}
      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
          {images.map((img, idx) => (
            <button
              key={img.id ?? idx}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`w-20 aspect-video rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                idx === activeIndex ? 'border-white scale-105' : 'border-transparent opacity-50 hover:opacity-90'
              }`}
            >
              <SafeImage
                src={img.url_thumb || img.url_card}
                alt={img.alt_text || `Miniature ${idx + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
