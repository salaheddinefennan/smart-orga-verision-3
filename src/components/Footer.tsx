import { Instagram, Lock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  OFFICIAL_BOOKING_WHATSAPP,
  OFFICIAL_EMAIL,
  OFFICIAL_PRIMARY_WHATSAPP,
} from '../../shared/defaults';
import { FR_LOCALE } from '../i18n/fr';
import type { SiteSettings } from '../types/travel';
import { buildTelUrl, buildWhatsAppUrl, sanitizeHref } from '../utils/format';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  siteSettings: SiteSettings;
  onNavigate: (path: string) => void;
}

export function Footer({ siteSettings, onNavigate }: FooterProps) {
  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const primaryNumber = siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP;
  const bookingNumber = siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP;
  const officialEmail = siteSettings.email || OFFICIAL_EMAIL;
  const primaryWaUrl = buildWhatsAppUrl(
    primaryNumber,
    `Bonjour ${agencyName}, je souhaite obtenir des renseignements sur vos voyages.`
  );
  const primaryTelUrl = buildTelUrl(primaryNumber);
  const bookingWaUrl = buildWhatsAppUrl(
    bookingNumber,
    `Bonjour ${agencyName}, je souhaite réserver ou me renseigner sur un voyage.`
  );
  const bookingTelUrl = buildTelUrl(bookingNumber);
  const igHandle = siteSettings.instagram_handle || '@smart_orga';
  const igHref = siteSettings.instagram_url ? sanitizeHref(siteSettings.instagram_url) : '';

  return (
    <footer className="bg-[#0B1220] text-slate-300 pt-14 pb-8">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800/80">
          {/* Colonne 1 : Présentation + Logo + Instagram */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center justify-center bg-white rounded-2xl px-4 py-3 shadow-xs hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C6289]"
              aria-label={`Accueil ${agencyName}`}
            >
              <BrandLogo
                src={siteSettings.logo_url}
                alt={agencyName}
                heightClassName="h-[88px] sm:h-[96px]"
                customImgClassName="h-9 w-auto max-w-[150px] object-contain"
              />
            </button>

            <p className="text-[13.5px] leading-relaxed text-slate-400">
              {siteSettings.footer_description}
            </p>

            {igHref ? (
              <a
                href={igHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800/70 border border-slate-700/70 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <Instagram className="w-3.5 h-3.5 text-pink-400" />
                <span>{igHandle}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800/70 border border-slate-700/70 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <Instagram className="w-3.5 h-3.5 text-pink-400" />
                <span>{igHandle}</span>
              </button>
            )}
          </div>

          {/* Colonne 2 : Navigation */}
          <div>
            <h3 className="font-display font-semibold text-white text-sm mb-4">Navigation</h3>
            <ul className="space-y-2.5 text-[13.5px] text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/sejours')}
                  className="hover:text-white transition-colors"
                >
                  Nos Séjours
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/voyage-prive')}
                  className="hover:text-white transition-colors"
                >
                  Devis Sur-Mesure
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/a-propos')}
                  className="hover:text-white transition-colors"
                >
                  À propos de {agencyName}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="hover:text-white transition-colors"
                >
                  Contact
                </button>
              </li>
              <li className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{FR_LOCALE.nav.admin}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Colonne 3 : Nos régions */}
          <div>
            <h3 className="font-display font-semibold text-white text-sm mb-4">Nos régions</h3>
            <ul className="space-y-2.5 text-[13.5px] text-slate-400">
              {[
                { label: 'Nord du Maroc', path: '/sejours?region=Nord' },
                { label: 'Sud du Maroc', path: '/sejours?region=Sud' },
                { label: "Région de l'Atlas", path: '/sejours?region=Atlas' },
                { label: 'Désert du Maroc', path: '/sejours?category=desert-aventure' },
                { label: 'Offres Spéciales', path: '/sejours?special=1' },
              ].map((r) => (
                <li key={r.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(r.path)}
                    className="hover:text-white transition-colors"
                  >
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Colonne 4 : Contact & Assistance */}
          <div>
            <h3 className="font-display font-semibold text-white text-sm mb-4">
              Contact & Assistance
            </h3>
            <ul className="space-y-3 text-[13.5px] text-slate-400">
              {primaryNumber && (
                <li className="flex items-center gap-2.5 flex-wrap">
                  <a
                    href={primaryTelUrl || '#'}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#109E61] shrink-0" />
                    <span>{primaryNumber}</span>
                  </a>
                  {primaryWaUrl && (
                    <a
                      href={primaryWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-medium text-[#25D366] hover:underline inline-flex items-center gap-1"
                      aria-label={`Contacter ${primaryNumber} sur WhatsApp`}
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </li>
              )}

              {bookingNumber && bookingNumber !== primaryNumber && (
                <li className="flex items-center gap-2.5 flex-wrap">
                  <a
                    href={bookingTelUrl || '#'}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#109E61] shrink-0" />
                    <span>{bookingNumber}</span>
                  </a>
                  {bookingWaUrl && (
                    <a
                      href={bookingWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-medium text-[#25D366] hover:underline inline-flex items-center gap-1"
                      aria-label={`Réserver via ${bookingNumber} sur WhatsApp`}
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </li>
              )}

              {officialEmail && (
                <li>
                  <a
                    href={`mailto:${officialEmail}`}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{officialEmail}</span>
                  </a>
                </li>
              )}

              {siteSettings.address && (
                <li className="inline-flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{siteSettings.address}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Barre légale inférieure */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {agencyName}. Tous droits réservés.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/conditions-generales')}
              className="hover:text-slate-300 transition-colors"
            >
              Conditions générales
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/confidentialite')}
              className="hover:text-slate-300 transition-colors"
            >
              Politique de confidentialité
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/annulation')}
              className="hover:text-slate-300 transition-colors"
            >
              Politique d&apos;annulation
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
