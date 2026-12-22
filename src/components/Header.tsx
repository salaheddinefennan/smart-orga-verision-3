import { useState } from 'react';
import { Calendar, Globe, Menu, MessageCircle, X } from 'lucide-react';
import { FR_LOCALE } from '../i18n/fr';
import type { SiteSettings } from '../types/travel';
import { buildWhatsAppUrl } from '../utils/format';

interface HeaderProps {
  siteSettings: SiteSettings;
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Header({ siteSettings, currentPath, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: FR_LOCALE.nav.home, path: '/' },
    { label: FR_LOCALE.nav.allTrips, path: '/sejours' },
    { label: FR_LOCALE.nav.privateTrip, path: '/voyage-prive' },
    { label: FR_LOCALE.nav.about, path: '/a-propos' },
    { label: FR_LOCALE.nav.contact, path: '/contact' },
  ];

  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.whatsapp || siteSettings.phone,
    `Bonjour ${agencyName}, je souhaite obtenir des informations sur vos voyages organisés.`
  );

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100">
      {/* Barre supérieure d'informations (conservée sur mobile/tablette) */}
      <div className="lg:hidden border-b border-slate-100 bg-slate-50/70 text-[12px] text-slate-600">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{siteSettings.top_bar_departures}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#109E61] transition-colors font-medium whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#109E61]" />
                <span>Assistance WhatsApp :</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {siteSettings.whatsapp || siteSettings.phone}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => handleLink('/contact')}
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#2B70A8] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#109E61]" />
                <span>Assistance & Contact</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation principale */}
      <div className="max-w-[1240px] lg:max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 h-[68px] lg:h-[76px] flex items-center justify-between gap-6">
        {/* Emplacement logo officiel SMART ORGA */}
        <div className="flex items-center shrink-0 lg:w-[220px]">
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-2.5 shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2670A3] rounded-lg py-1"
            aria-label={`Accueil ${agencyName}`}
          >
            {siteSettings.logo_url ? (
              <img
                src={siteSettings.logo_url}
                alt={agencyName}
                className="h-10 lg:h-11 w-auto max-w-[175px] object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#2670A3] text-white flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-xs">
                  SO
                </div>
                <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 whitespace-nowrap">
                  {agencyName}
                </span>
              </div>
            )}
          </button>
        </div>

        {/* Liens desktop centrés horizontalement */}
        <nav
          className="hidden md:flex flex-1 items-center justify-center gap-6 lg:gap-9"
          aria-label="Navigation principale"
        >
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLink(item.path)}
                className={`text-[14px] lg:text-[14.5px] font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  active
                    ? 'text-[#2670A3] border-[#2670A3] lg:border-transparent lg:font-semibold'
                    : 'text-slate-600 lg:text-slate-700 border-transparent hover:text-[#2670A3]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone droite : Sélecteur FR (prêt pour i18n) + Menu mobile */}
        <div className="flex items-center justify-end gap-3 shrink-0 lg:w-[220px]">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-lg lg:rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] whitespace-nowrap"
            title="Langue active : Français"
          >
            <Globe className="w-3.5 h-3.5 text-[#2670A3]" />
            <span>FR</span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menu mobile */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-1 shadow-lg">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLink(item.path)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active ? 'bg-[#2B70A8]/10 text-[#2B70A8]' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleLink('/sejours')}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#2B70A8] text-white text-sm font-semibold text-center"
            >
              Découvrir nos séjours
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-4 rounded-lg bg-[#109E61] text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
