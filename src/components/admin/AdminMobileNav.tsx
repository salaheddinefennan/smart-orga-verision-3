import { useEffect, useState, type ComponentType } from 'react';
import {
  CalendarCheck,
  Compass,
  ExternalLink,
  FolderTree,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquareQuote,
  MoreHorizontal,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

export type AdminNavSection =
  | 'overview'
  | 'trips'
  | 'categories'
  | 'homepage'
  | 'bookings'
  | 'testimonials'
  | 'community'
  | 'settings';

interface AdminMobileTopBarProps {
  logoUrl?: string | null;
  agencyName: string;
  activeLabel: string;
  isPreviewLocked: boolean;
  isActiveStaging: boolean;
  onCreateTrip: () => void;
  onNavigateHome: () => void;
}

export function AdminMobileTopBar({
  logoUrl,
  agencyName,
  activeLabel,
  isPreviewLocked,
  isActiveStaging,
  onCreateTrip,
  onNavigateHome,
}: AdminMobileTopBarProps) {
  return (
    <header className="md:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onNavigateHome}
          aria-label="Voir le site public"
          className="shrink-0 flex items-center justify-center rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C6289]/30"
        >
          <BrandLogo
            src={logoUrl ?? undefined}
            alt={agencyName || 'Smart Orga'}
            heightClassName="h-8"
            customImgClassName="h-7 w-auto max-w-[78px] object-contain"
          />
        </button>
        <div className="h-5 w-px bg-slate-200 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="font-display font-bold text-[15px] leading-tight text-slate-900 truncate">
              {activeLabel}
            </h1>
            {isPreviewLocked ? (
              <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-bold uppercase tracking-wide text-amber-800 whitespace-nowrap">
                Aperçu
              </span>
            ) : (
              isActiveStaging && (
                <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-bold uppercase tracking-wide text-amber-800 whitespace-nowrap">
                  STAGING
                </span>
              )
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isPreviewLocked ? (
          <button
            type="button"
            onClick={onNavigateHome}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap active:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>Site</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onCreateTrip}
            aria-label="Nouveau voyage"
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#2C6289] active:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Voyage</span>
          </button>
        )}
      </div>
    </header>
  );
}

interface AdminMobileBottomNavProps {
  activeSection: AdminNavSection;
  onSelectSection: (section: AdminNavSection) => void;
  newBookingsCount: number;
  isPreviewLocked: boolean;
  adminEmail: string;
  onCreateTrip: () => void;
  onNavigateHome: () => void;
  onLogout: () => void;
}

const PRIMARY_TABS: Array<{
  id: AdminNavSection;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Accueil', icon: LayoutDashboard },
  { id: 'trips', label: 'Voyages', icon: Compass },
  { id: 'bookings', label: 'Demandes', icon: CalendarCheck },
  { id: 'homepage', label: 'Site', icon: Home },
];

const SECONDARY_ITEMS: Array<{
  id: AdminNavSection;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  {
    id: 'categories',
    label: 'Catégories',
    description: 'Thématiques, descriptions et visuels',
    icon: FolderTree,
  },
  {
    id: 'testimonials',
    label: 'Avis clients',
    description: 'Témoignages, photos et publication',
    icon: MessageSquareQuote,
  },
  {
    id: 'community',
    label: 'Équipe, FAQ & IG',
    description: 'Membres, questions et galerie Instagram',
    icon: Users,
  },
  {
    id: 'settings',
    label: 'Paramètres',
    description: 'Logo, coordonnées, réseaux et textes légaux',
    icon: Settings,
  },
];

export function AdminMobileBottomNav({
  activeSection,
  onSelectSection,
  newBookingsCount,
  isPreviewLocked,
  adminEmail,
  onCreateTrip,
  onNavigateHome,
  onLogout,
}: AdminMobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isSecondaryActive = SECONDARY_ITEMS.some((item) => item.id === activeSection);

  useEffect(() => {
    if (!moreOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  return (
    <>
      <nav
        aria-label="Navigation principale administration"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[62px] px-1">
          {PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const showBadge =
              item.id === 'bookings' && !isPreviewLocked && newBookingsCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectSection(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-0.5 rounded-xl transition-colors ${
                  active ? 'text-[#2C6289]' : 'text-slate-500 active:text-slate-800'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                    active ? 'bg-[#EDF3F7]' : 'bg-transparent'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                  {showBadge && (
                    <span className="absolute -top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#109E61] text-white text-[9.5px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-white">
                      {newBookingsCount > 99 ? '99+' : newBookingsCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10.5px] leading-none truncate max-w-full ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] px-0.5 rounded-xl transition-colors ${
              moreOpen || isSecondaryActive
                ? 'text-[#2C6289]'
                : 'text-slate-500 active:text-slate-800'
            }`}
          >
            <span
              className={`flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                moreOpen || isSecondaryActive ? 'bg-[#EDF3F7]' : 'bg-transparent'
              }`}
            >
              <MoreHorizontal className="w-[20px] h-[20px]" />
            </span>
            <span
              className={`text-[10.5px] leading-none ${
                moreOpen || isSecondaryActive ? 'font-bold' : 'font-medium'
              }`}
            >
              Plus
            </span>
          </button>
        </div>
      </nav>

      {/* Menu secondaire Bottom Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Menu secondaire"
        >
          <div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl shadow-2xl max-h-[84dvh] flex flex-col overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* Poignée visuelle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300/90" />
            </div>

            <div className="px-5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Plus de sections
                </h2>
                <p className="text-[11.5px] text-slate-500">
                  Administration Smart Orga
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fermer le menu"
                className="w-10 h-10 rounded-full bg-slate-100 active:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-3 space-y-4">
              {!isPreviewLocked && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onCreateTrip();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[#2C6289] active:bg-[#234F6F] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Nouveau voyage</span>
                </button>
              )}

              <div className="space-y-1">
                {SECONDARY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onSelectSection(item.id);
                      }}
                      className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3.5 text-left transition-colors ${
                        active
                          ? 'bg-[#EDF3F7] text-[#2C6289]'
                          : 'text-slate-800 active:bg-slate-100'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-white text-[#2C6289] shadow-xs'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm leading-tight truncate">
                          {item.label}
                        </p>
                        <p
                          className={`text-[11.5px] leading-snug truncate mt-0.5 ${
                            active ? 'text-[#2C6289]/80' : 'text-slate-500'
                          }`}
                        >
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigateHome();
                  }}
                  className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 bg-white active:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-3"
                >
                  <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Voir le site public</span>
                </button>

                {isPreviewLocked ? (
                  <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs font-semibold text-amber-800">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Aperçu en lecture seule</span>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 space-y-2">
                    {adminEmail && (
                      <p className="text-[11.5px] font-medium text-slate-500 truncate px-1">
                        {adminEmail}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onLogout();
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl text-red-600 active:bg-red-50 text-sm font-semibold flex items-center justify-center gap-2 border border-red-200/70 bg-white"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
