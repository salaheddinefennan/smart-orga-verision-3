import { useState } from 'react';
import { Calendar, Globe, Menu, MessageCircle, X } from 'lucide-react';
import { OFFICIAL_PRIMARY_WHATSAPP } from '../../shared/defaults';
import { FR_LOCALE } from '../i18n/fr';
import type { SiteSettings } from '../types/travel';
import { buildWhatsAppUrl } from '../utils/format';
import { BrandLogo } from './BrandLogo';
import { PWAInstallIconButton } from './PWAInstallUI';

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
  const primaryWhatsapp = siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP;
  const whatsappUrl = buildWhatsAppUrl(
    primaryWhatsapp,
    `Bonjour ${agencyName}, je souhaite obtenir des informations sur vos voyages organisés.`
  );

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100">
      {/* Barre supérieure d'informations (masquée sur mobile pour un header fin sans débordement, conservée sur tablette) */}
      <div className="hidden md:block lg:hidden border-b border-slate-100 bg-slate-50/70 text-[12px] text-slate-600">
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
                  {primaryWhatsapp}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => handleLink('/contact')}
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#2C6289] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#109E61]" />
                <span>Assistance & Contact</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation principale */}
      <div className="max-w-[1240px] lg:max-w-[1380px] mx-auto px-4 md:px-6 lg:px-10 h-[62px] md:h-[68px] lg:h-[76px] flex items-center justify-between gap-3 md:gap-6">
        {/* Emplacement logo officiel SMART ORGA */}
        <div className="flex items-center shrink-0 lg:w-[220px]">
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C6289] rounded-lg py-0.5"
            aria-label={`Accueil ${agencyName}`}
          >
            <BrandLogo
              src={siteSettings.logo_url}
              alt={agencyName}
              heightClassName="h-[46px] md:h-[56px] lg:h-[64px]"
              customImgClassName="h-9 md:h-10 lg:h-11 w-auto max-w-[160px] md:max-w-[175px] object-contain"
            />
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
                    ? 'text-[#2C6289] border-[#2C6289] lg:border-transparent lg:font-semibold'
                    : 'text-slate-600 lg:text-slate-700 border-transparent hover:text-[#2C6289]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone droite : Icône d'installation PWA discrète + Sélecteur FR + Menu mobile */}
        <div className="flex items-center justify-end gap-2 sm:gap-2.5 shrink-0 lg:w-[220px]">
          <PWAInstallIconButton />

          <div
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-lg lg:rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] whitespace-nowrap"
            title="Langue active : Français"
          >
            <Globe className="w-3.5 h-3.5 text-[#2C6289]" />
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
                  active ? 'bg-[#2C6289]/10 text-[#2C6289]' : 'text-slate-700 hover:bg-slate-50'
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
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#2C6289] text-white text-sm font-semibold text-center"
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
