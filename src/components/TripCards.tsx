import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Images,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import { FR_LOCALE } from '../i18n/fr';
import type { SiteSettings, TripSummary } from '../types/travel';
import { OFFICIAL_BOOKING_WHATSAPP } from '../../shared/defaults';
import { buildWhatsAppUrl, formatFrenchTripTitle, formatMad } from '../utils/format';
import { useIsMobileViewport } from '../utils/useIsMobileViewport';
import { SafeImage } from './SafeImage';

interface CardNavProps {
  trip: TripSummary;
  onOpenTrip: (slug: string) => void;
}

function formatCompactDepartureCities(raw?: string): string {
  if (!raw) return '';
  const parts = raw
    .split(/[·,]+/)
    .map((city) => city.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length <= 2) return parts.join(', ');
  return `${parts[0]}, ${parts[1]} +${parts.length - 2}`;
}

export function FeaturedTripCompactCard({ trip, onOpenTrip }: CardNavProps) {
  const isMobile = useIsMobileViewport();
  const compactCities = formatCompactDepartureCities(trip.departure_cities);

  return (
    <article
      onClick={() => onOpenTrip(trip.slug)}
      className="group cursor-pointer h-full bg-white rounded-[15px] border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
    >
      <div className="relative aspect-video overflow-hidden bg-slate-100 shrink-0">
        <SafeImage
          src={trip.primary_image_card || trip.primary_image_large}
          alt={trip.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-[#262E3A]/88 text-[#FDE68A] text-[9.5px] sm:text-[10px] font-bold tracking-[0.04em] uppercase leading-none">
          {FR_LOCALE.labels.featured}
        </span>
      </div>

      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col">
        <h3 className="font-display font-bold text-[13.5px] sm:text-[15px] leading-[1.28] max-md:text-[clamp(0.8125rem,3.45vw,0.9375rem)] max-md:leading-[1.3] max-md:tracking-[-0.015em] max-md:break-normal max-md:[hyphens:none] max-md:[overflow-wrap:normal] max-md:[text-wrap:balance] text-[#0B172A] min-h-[2.56em] group-hover:text-[#2C6289] transition-colors">
          {isMobile ? formatFrenchTripTitle(trip.title) : trip.title}
        </h3>

        <div className="mt-1.5 sm:mt-2 space-y-1 text-[11px] sm:text-[12px] text-slate-600 leading-[1.3]">
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#C26B0E] shrink-0" />
            <span className="truncate font-medium text-slate-700">
              {trip.primary_departure_label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500 min-w-0">
            {trip.duration_label.trim() && (
              <span className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
                <span>{trip.duration_label}</span>
              </span>
            )}
            {compactCities && (
              <span className="inline-flex items-center gap-1 sm:gap-1.5 min-w-0 max-w-full">
                <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{compactCities}</span>
              </span>
            )}
          </div>
        </div>

        <div className="mt-auto pt-2.5 sm:pt-3">
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 flex items-baseline gap-1">
            <span className="font-display font-extrabold text-[17px] sm:text-[19px] leading-none text-[#0B172A] tabular-nums">
              {formatMad(trip.base_price)}
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#B45309] uppercase">
              MAD
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function StandardTripCard({ trip, onOpenTrip }: CardNavProps) {
  const isMobile = useIsMobileViewport();
  const discount =
    trip.old_price && trip.old_price > trip.base_price
      ? trip.old_price - trip.base_price
      : 0;

  const routePreview =
    trip.itinerary_steps.length > 0
      ? trip.itinerary_steps.join(' · ')
      : trip.destination;

  return (
    <article
      onClick={() => onOpenTrip(trip.slug)}
      className="group cursor-pointer h-full bg-white rounded-2xl border border-slate-200/85 shadow-[0_2px_12px_rgba(15,23,42,0.045)] hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col"
    >
      <div className="relative aspect-video overflow-hidden bg-slate-100 shrink-0">
        <SafeImage
          src={trip.primary_image_card || trip.primary_image_large}
          alt={trip.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15 pointer-events-none" />

        {trip.category_title && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-900/75 backdrop-blur-xs text-white text-[10.5px] font-semibold">
            {trip.category_title}
          </span>
        )}

        {trip.is_popular && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/95 text-slate-800 text-[10.5px] font-semibold shadow-xs">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>{FR_LOCALE.labels.popular}</span>
          </span>
        )}

        {discount > 0 && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#109E61] text-white text-[11px] font-bold tabular-nums">
            -{formatMad(discount)} MAD
          </span>
        )}

        {trip.duration_label.trim() && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[11px] font-medium">
            <Clock className="w-3 h-3" />
            <span>{trip.duration_label}</span>
          </span>
        )}
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 truncate mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#2C6289]/80 shrink-0" />
            <span className="truncate">{routePreview}</span>
          </div>

          <h3 className="font-display font-bold text-[15px] sm:text-[15.5px] lg:text-[16px] leading-[1.32] max-md:text-[clamp(0.9375rem,3.9vw,1rem)] max-md:leading-[1.32] max-md:tracking-[-0.015em] max-md:break-normal max-md:[hyphens:none] max-md:[overflow-wrap:normal] max-md:[text-wrap:balance] text-[#0B172A] min-h-[2.64em] group-hover:text-[#2C6289] transition-colors">
            {isMobile ? formatFrenchTripTitle(trip.title) : trip.title}
          </h3>

          <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-[#109E61] shrink-0" />
            <span className="truncate">{trip.primary_departure_label}</span>
          </div>
        </div>

        <div className="mt-auto pt-3">
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span className="truncate">{FR_LOCALE.labels.perPersonAllInclusive}</span>
              {trip.old_price && trip.old_price > trip.base_price && (
                <span className="line-through tabular-nums shrink-0 ml-2">
                  {formatMad(trip.old_price)} MAD
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1 shrink-0">
                <span className="font-display font-extrabold text-[19px] lg:text-[20px] leading-none text-[#0B172A] tabular-nums">
                  {formatMad(trip.base_price)}
                </span>
                <span className="text-[11px] font-bold text-[#2C6289]">MAD</span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTrip(trip.slug);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#A6CBE3] bg-[#F7FBFE] text-[#2C6289] group-hover:bg-[#2C6289] group-hover:border-[#2C6289] group-hover:text-white text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <span>{FR_LOCALE.labels.seeProgram}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

interface DetailedCardProps extends CardNavProps {
  siteSettings: SiteSettings;
  onRequestBooking: (trip: TripSummary) => void;
}

export function DetailedSimilarTripCard({
  trip,
  siteSettings,
  onOpenTrip,
  onRequestBooking,
}: DetailedCardProps) {
  const isMobile = useIsMobileViewport();
  const discount =
    trip.old_price && trip.old_price > trip.base_price
      ? trip.old_price - trip.base_price
      : 0;

  const routePreview =
    trip.itinerary_steps.length > 0
      ? trip.itinerary_steps.join(' · ')
      : trip.destination;

  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP,
    `Bonjour ${siteSettings.agency_name}, je souhaite réserver le séjour « ${trip.title} » (${formatMad(trip.base_price)} MAD).`
  );

  return (
    <article className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col">
      <div
        onClick={() => onOpenTrip(trip.slug)}
        className="relative aspect-video overflow-hidden bg-slate-100 cursor-pointer"
      >
        <SafeImage
          src={trip.primary_image_card || trip.primary_image_large}
          alt={trip.title}
          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />

        {trip.is_popular && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-white text-slate-800 text-[11px] font-semibold shadow-xs">
            {FR_LOCALE.labels.popular}
          </span>
        )}

        {trip.image_count > 1 && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/75 text-white text-[11px] font-semibold tabular-nums">
            <Images className="w-3 h-3" />
            <span>{trip.image_count}</span>
          </span>
        )}

        {discount > 0 && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#109E61] text-white text-[11.5px] font-bold tabular-nums">
            -{formatMad(discount)} MAD
          </span>
        )}

        {trip.duration_label.trim() && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-[11px] font-medium">
            <Clock className="w-3 h-3" />
            <span>{trip.duration_label}</span>
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 truncate mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{routePreview}</span>
          </div>

          <h3
            onClick={() => onOpenTrip(trip.slug)}
            className="cursor-pointer font-display font-bold text-[16px] leading-snug max-md:text-[clamp(0.9375rem,3.9vw,1rem)] max-md:leading-[1.3] max-md:tracking-[-0.015em] max-md:break-normal max-md:[hyphens:none] max-md:[overflow-wrap:normal] max-md:[text-wrap:balance] text-slate-900 hover:text-[#2C6289] transition-colors"
          >
            {isMobile ? formatFrenchTripTitle(trip.title) : trip.title}
          </h3>

          {(trip.primary_departure_label.trim() || trip.participants_range.trim()) && (
            <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-[12px] text-slate-600">
              {trip.primary_departure_label.trim() && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-medium text-slate-800 truncate">{trip.primary_departure_label}</span>
                </div>
              )}
              {trip.participants_range.trim() && (
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{trip.participants_range}</span>
                </div>
              )}
            </div>
          )}

          {trip.highlights_preview.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-400">Points forts</p>
              {trip.highlights_preview.slice(0, 3).map((hl) => (
                <div key={hl} className="flex items-start gap-1.5 text-[12px] text-slate-600">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#109E61] shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{hl}</span>
                </div>
              ))}
            </div>
          )}

          {trip.departure_cities.trim() && (
            <p className="mt-3 text-[11.5px] text-slate-500 truncate">{trip.departure_cities}</p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold text-[20px] text-slate-900 tabular-nums">
                  {formatMad(trip.base_price)}
                </span>
                <span className="text-xs font-bold text-slate-600">MAD</span>
                {trip.old_price && trip.old_price > trip.base_price && (
                  <span className="text-xs text-slate-400 line-through tabular-nums">
                    {formatMad(trip.old_price)} MAD
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">{FR_LOCALE.labels.perPersonAllInclusive}</p>
            </div>

            <button
              type="button"
              onClick={() => onOpenTrip(trip.slug)}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2C6289] hover:underline whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Programme</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRequestBooking(trip)}
              className="py-2 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[12.5px] font-semibold transition-colors"
            >
              Demander
            </button>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-[#109E61] hover:bg-[#0D8A54] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Réserver</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onRequestBooking(trip)}
                className="py-2 px-3 rounded-lg bg-[#109E61] hover:bg-[#0D8A54] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Réserver</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

interface DiscoveryBannerCardProps {
  imageUrl?: string;
  onExplore: () => void;
}

export function DiscoveryBannerCard({ imageUrl, onExplore }: DiscoveryBannerCardProps) {
  return (
    <div
      onClick={onExplore}
      className="group cursor-pointer relative h-full rounded-2xl overflow-hidden min-h-[340px] lg:min-h-[395px] flex flex-col justify-between p-6 text-white shadow-sm hover:shadow-md transition-all"
    >
      <SafeImage
        src={imageUrl || '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg'}
        alt="Découvrez tous nos séjours"
        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0E3F52]/80 via-[#0C2F3E]/70 to-[#08242C]/90" />

      <div className="relative z-10 w-10 h-10 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 flex items-center justify-center">
        <Compass className="w-5 h-5 text-white" />
      </div>

      <div className="relative z-10 space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-white/80">Envie de découvrir davantage ?</p>
          <h3 className="font-display font-extrabold text-2xl leading-tight text-white">
            Découvrez tous nos séjours
          </h3>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExplore();
          }}
          className="w-full py-3 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-between transition-colors"
        >
          <span>{FR_LOCALE.labels.seeAllTrips}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
