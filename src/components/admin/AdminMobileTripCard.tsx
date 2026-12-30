import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  MoreVertical,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { SafeImage } from '../SafeImage';
import type { TripSummary } from '../../types/travel';
import { formatMad } from '../../utils/format';

interface AdminMobileTripCardProps {
  trip: TripSummary;
  onEdit: (tripId: number) => void;
  onToggleStatus: (trip: TripSummary) => Promise<void>;
  onToggleFlag: (
    trip: TripSummary,
    flag: 'is_featured' | 'is_weekly' | 'is_special_offer'
  ) => Promise<void>;
  onDelete: (tripId: number) => Promise<void>;
}

export function AdminMobileTripCard({
  trip,
  onEdit,
  onToggleStatus,
  onToggleFlag,
  onDelete,
}: AdminMobileTripCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!menuOpen) {
      setConfirmDelete(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const activeFlags = [
    trip.is_featured ? 'Une' : null,
    trip.is_weekly ? 'Semaine' : null,
    trip.is_special_offer ? 'Promo' : null,
  ].filter(Boolean) as string[];

  const runAction = async (fn: () => Promise<void>, closeAfter = false) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      if (closeAfter) setMenuOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <article className="bg-white rounded-2xl border border-slate-200/85 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => onEdit(trip.id)}
            className="shrink-0 rounded-xl overflow-hidden bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2C6289]/30"
            aria-label={`Modifier ${trip.title}`}
          >
            <SafeImage
              src={trip.primary_image_thumb || trip.primary_image_card}
              alt={trip.title}
              className="w-[88px] h-[64px] object-cover"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(trip.id)}
                className="text-left min-w-0 flex-1"
              >
                <h3 className="font-display font-bold text-[14px] leading-snug text-slate-900 line-clamp-2">
                  {trip.title}
                </h3>
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={`Actions pour ${trip.title}`}
                className="-mt-1 -mr-1 w-11 h-11 rounded-xl text-slate-500 active:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[12px] text-slate-500 truncate -mt-1.5">
              {trip.destination}
              {trip.duration_label ? ` · ${trip.duration_label}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                trip.status === 'published'
                  ? 'bg-emerald-50 text-[#109E61] border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {trip.status === 'published' ? 'Publié' : 'Brouillon'}
            </span>
            {trip.is_demo && (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold whitespace-nowrap">
                Démo
              </span>
            )}
            {activeFlags.length > 0 && (
              <span className="text-[11px] font-medium text-[#2C6289] truncate">
                {activeFlags.join(' · ')}
              </span>
            )}
          </div>

          <p className="font-display font-extrabold text-[14px] text-slate-900 tabular-nums whitespace-nowrap shrink-0">
            {formatMad(trip.base_price)}{' '}
            <span className="text-[11px] font-semibold text-slate-500">MAD</span>
          </p>
        </div>
      </article>

      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Actions pour ${trip.title}`}
        >
          <div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => !busy && setMenuOpen(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl shadow-2xl max-h-[84dvh] flex flex-col overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300/90" />
            </div>

            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 shrink-0">
              <SafeImage
                src={trip.primary_image_thumb || trip.primary_image_card}
                alt={trip.title}
                className="w-14 h-11 rounded-xl object-cover shrink-0 bg-slate-100"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-sm text-slate-900 truncate">
                  {trip.title}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {formatMad(trip.base_price)} MAD ·{' '}
                  {trip.status === 'published' ? 'Publié' : 'Brouillon'}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setMenuOpen(false)}
                aria-label="Fermer"
                className="w-10 h-10 rounded-full bg-slate-100 active:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-3 space-y-3">
              {!confirmDelete ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(trip.id);
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#2C6289] active:bg-[#234F6F] text-white text-sm font-semibold flex items-center gap-3 disabled:opacity-60"
                  >
                    <Edit3 className="w-4 h-4 shrink-0" />
                    <span>Modifier le voyage</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction(() => onToggleStatus(trip), true)}
                    className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white active:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center gap-3 disabled:opacity-60"
                  >
                    {trip.status === 'published' ? (
                      <>
                        <EyeOff className="w-4 h-4 text-slate-500 shrink-0" />
                        <span>Passer en brouillon</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4 text-[#109E61] shrink-0" />
                        <span>Publier ce voyage</span>
                      </>
                    )}
                  </button>

                  <div className="space-y-1.5 pt-1">
                    <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Mises en avant
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'is_featured', label: 'Une', icon: Star },
                          { key: 'is_weekly', label: 'Semaine', icon: Check },
                          { key: 'is_special_offer', label: 'Promo', icon: Tag },
                        ] as const
                      ).map((fl) => {
                        const active = Boolean(trip[fl.key]);
                        const Icon = fl.icon;
                        return (
                          <button
                            key={fl.key}
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(() => onToggleFlag(trip, fl.key), false)}
                            className={`min-h-[46px] px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 ${
                              active
                                ? 'bg-[#EDF3F7] text-[#2C6289] border-sky-200'
                                : 'bg-white text-slate-600 border-slate-200 active:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{fl.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                      className="w-full min-h-[48px] px-4 rounded-2xl border border-red-200/80 bg-red-50/50 active:bg-red-100/70 text-red-600 text-sm font-semibold flex items-center gap-3 disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>Supprimer ce voyage</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-4 space-y-3">
                  <div className="space-y-1">
                    <p className="font-display font-bold text-sm text-red-900">
                      Supprimer définitivement ce voyage ?
                    </p>
                    <p className="text-xs text-red-700 leading-relaxed">
                      « {trip.title} » sera retiré du catalogue. Cette action est irréversible.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(() => onDelete(trip.id), true)}
                      className="min-h-[44px] rounded-xl bg-red-600 active:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {busy ? 'Suppression...' : 'Supprimer'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
