import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Maximize2,
  MessageCircle,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { BookingModal } from '../components/BookingModal';
import { LightboxModal } from '../components/LightboxModal';
import { SafeImage } from '../components/SafeImage';
import { DetailedSimilarTripCard } from '../components/TripCards';
import { FR_LOCALE } from '../i18n/fr';
import { isFrontendSupabaseEnabled } from '../lib/supabaseClient';
import { fetchSupabaseTripDetail } from '../lib/supabasePublicRead';
import type { SiteSettings, TripDetail, TripSectionBlock, TripSummary } from '../types/travel';
import { OFFICIAL_BOOKING_WHATSAPP } from '../../shared/defaults';
import {
  filterUpcomingDepartures,
  formatDateFr,
  formatRecurrenceSummary,
  normalizeIsoDate,
  pickPrimaryDepartureLabel,
} from '../../shared/tripSchedule';
import {
  buildWhatsAppUrl,
  formatFrenchTripTitle,
  formatMad,
  getMobileTripDetailTitleClasses,
  pushRecentlyViewedTrip,
  updatePageSeo,
} from '../utils/format';
import { useIsMobileViewport } from '../utils/useIsMobileViewport';

interface TripDetailPageProps {
  slug: string;
  siteSettings: SiteSettings;
  onOpenTrip: (slug: string) => void;
  onNavigate: (path: string) => void;
  onRequestBookingCard: (trip: TripSummary) => void;
}

export function TripDetailPage({
  slug,
  siteSettings,
  onOpenTrip,
  onNavigate,
  onRequestBookingCard,
}: TripDetailPageProps) {
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [similarTrips, setSimilarTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [expandedPackageKeys, setExpandedPackageKeys] = useState<string[]>([]);
  const [cancellationOpen, setCancellationOpen] = useState(false);
  const [datesModalOpen, setDatesModalOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [showAllDates, setShowAllDates] = useState(false);
  const isMobile = useIsMobileViewport();

  useEffect(() => {
    if (!datesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDatesModalOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [datesModalOpen]);

  useEffect(() => {
    let active = true;
    const loadTrip = async () => {
      setLoading(true);
      setNotFound(false);
      setActiveImageIdx(0);
      setExpandedPackageKeys([]);
      setCancellationOpen(false);
      setDatesModalOpen(false);
      setShowAllDates(false);
      try {
        let data: { trip: TripDetail; similarTrips: TripSummary[] } | null = null;
        if (isFrontendSupabaseEnabled) {
          data = await fetchSupabaseTripDetail(slug);
          if (!data) {
            if (active) setNotFound(true);
            return;
          }
        } else {
          const res = await fetch(`/api/trips/${encodeURIComponent(slug)}`);
          if (!res.ok) {
            if (active) setNotFound(true);
            return;
          }
          data = (await res.json()) as { trip: TripDetail; similarTrips: TripSummary[] };
        }
        if (!active) return;

        const loadedTrip = data.trip;
        setTrip(loadedTrip);
        setSimilarTrips(data.similarTrips ?? []);

        const defPkg =
          loadedTrip.packages.find((p) => p.is_default) ?? loadedTrip.packages[0] ?? null;
        setSelectedPackageId(defPkg?.id ?? null);

        pushRecentlyViewedTrip(loadedTrip);
        updatePageSeo({
          title: loadedTrip.seo_title || `${loadedTrip.title} — ${siteSettings.agency_name}`,
          description:
            loadedTrip.seo_description ||
            loadedTrip.full_description ||
            loadedTrip.short_description,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'TouristTrip',
            name: loadedTrip.title,
            description: loadedTrip.full_description || loadedTrip.short_description,
            touristType: 'Voyage organisé',
            offers: {
              '@type': 'Offer',
              price: String(defPkg?.price ?? loadedTrip.base_price),
              priceCurrency: 'MAD',
              availability: 'https://schema.org/InStock',
            },
          },
        });
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadTrip();
    return () => {
      active = false;
    };
  }, [slug, siteSettings.agency_name]);

  if (loading) {
    return (
      <main className="max-w-[1240px] mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-5 w-64 bg-slate-100 rounded animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-[420px] bg-slate-100 rounded-2xl animate-pulse" />
          <div className="lg:col-span-4 h-[340px] bg-slate-100 rounded-2xl animate-pulse" />
        </div>
      </main>
    );
  }

  if (notFound || !trip) {
    return (
      <main className="max-w-[1240px] mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display font-extrabold text-2xl text-slate-900">
          Séjour introuvable
        </h1>
        <p className="text-sm text-slate-500">
          Ce voyage n&apos;est plus disponible ou son adresse a été modifiée.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/sejours')}
          className="px-5 py-2.5 rounded-xl bg-[#2C6289] text-white text-sm font-semibold"
        >
          Voir tous nos séjours
        </button>
      </main>
    );
  }

  const gallery =
    trip.images.length > 0
      ? trip.images
      : [
          {
            url_thumb: trip.primary_image_thumb,
            url_card: trip.primary_image_card,
            url_large: trip.primary_image_large,
            alt_text: trip.title,
            is_primary: true,
            sort_order: 0,
          },
        ];
  const currentImg = gallery[activeImageIdx] ?? gallery[0];

  const selectedPackage =
    trip.packages.find((p) => p.id === selectedPackageId) ??
    trip.packages.find((p) => p.is_default) ??
    trip.packages[0] ??
    null;
  const activePrice = selectedPackage ? selectedPackage.price : trip.base_price;
  const activeOldPrice = selectedPackage ? selectedPackage.old_price : trip.old_price;

  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const upcomingDepartures = filterUpcomingDepartures(trip.departures);
  const upcomingDated = upcomingDepartures.filter((d) => Boolean(normalizeIsoDate(d.departure_date)));
  const primaryDepartureLabel = pickPrimaryDepartureLabel(trip.departures, trip);
  const recurrenceText =
    trip.departure_mode === 'recurring' && (trip.recurrence_days?.length ?? 0) > 0
      ? formatRecurrenceSummary(trip.recurrence_days ?? [])
      : '';
  const mobileDepartureSummary = recurrenceText
    ? recurrenceText
    : upcomingDated.length > 0
      ? formatDateFr(upcomingDated[0].departure_date)
      : '';
  const visibleDated = showAllDates ? upcomingDated : upcomingDated.slice(0, 8);
  const waDirectUrl = buildWhatsAppUrl(
    siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP,
    [
      `Bonjour ${agencyName}, je souhaite réserver ce séjour :`,
      `- Séjour : ${trip.title}`,
      selectedPackage ? `- Formule : ${selectedPackage.name} (${formatMad(activePrice)} MAD)` : `- Tarif : ${formatMad(activePrice)} MAD`,
      `- Départ : ${primaryDepartureLabel}`,
    ].join('\n')
  );

  const renderCustomSection = (sec: TripSectionBlock) => {
    if (!sec.is_visible) return null;
    const payload = sec.payload ?? {};

    if (sec.block_type === 'text' || sec.block_type === 'info') {
      return (
        <section
          key={sec.id ?? sec.title}
          className="p-5 rounded-2xl bg-[#F4F7FA] border border-sky-100 space-y-2"
        >
          <div className="flex items-center gap-2 text-[#2C6289]">
            <Info className="w-4 h-4 shrink-0" />
            <h3 className="font-display font-bold text-base text-slate-900">{sec.title}</h3>
          </div>
          {typeof payload.text === 'string' && (
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {payload.text}
            </p>
          )}
        </section>
      );
    }

    if (sec.block_type === 'image_text') {
      return (
        <section
          key={sec.id ?? sec.title}
          className="p-5 rounded-2xl border border-slate-200 bg-white grid grid-cols-1 sm:grid-cols-12 gap-5 items-center"
        >
          {typeof payload.image_url === 'string' && payload.image_url && (
            <div className="sm:col-span-5 aspect-video rounded-xl overflow-hidden bg-slate-100">
              <SafeImage
                src={payload.image_url}
                alt={sec.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="sm:col-span-7 space-y-2">
            <h3 className="font-display font-bold text-base text-slate-900">{sec.title}</h3>
            {typeof payload.text === 'string' && (
              <p className="text-sm text-slate-600 leading-relaxed">{payload.text}</p>
            )}
          </div>
        </section>
      );
    }

    if (sec.block_type === 'highlights' && Array.isArray(payload.items)) {
      return (
        <section key={sec.id ?? sec.title} className="space-y-3">
          <h3 className="font-display font-bold text-lg text-slate-900">{sec.title}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(payload.items as string[]).map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-[#109E61] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.block_type === 'faq' && Array.isArray(payload.items)) {
      return (
        <section key={sec.id ?? sec.title} className="space-y-3">
          <h3 className="font-display font-bold text-lg text-slate-900">{sec.title}</h3>
          <div className="space-y-2.5">
            {(payload.items as Array<{ q: string; a: string }>).map((row, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                <p className="font-semibold text-sm text-slate-900">{row.q}</p>
                <p className="text-xs sm:text-sm text-slate-600">{row.a}</p>
              </div>
            ))}
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <main className="bg-white pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-16 overflow-x-clip">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-4 sm:pt-8">
        {/* Fil d'Ariane */}
        <nav aria-label="Fil d'Ariane" className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 sm:mb-6">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="hover:text-[#2C6289] transition-colors"
          >
            Accueil
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate('/sejours')}
            className="hover:text-[#2C6289] transition-colors"
          >
            Nos Séjours
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate(`/sejours?q=${encodeURIComponent(trip.destination)}`)}
            className="hover:text-[#2C6289] transition-colors"
          >
            {trip.destination}
          </button>
          <span>/</span>
          <span className="text-slate-800 font-medium line-clamp-1">{trip.title}</span>
        </nav>

        {/* Grille 2 colonnes (Sticky borné à cette section uniquement) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Colonne principale gauche */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-8 min-w-0">
            {/* Galerie de photos */}
            <div className="space-y-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-100 group">
                <SafeImage
                  src={currentImg?.url_large || currentImg?.url_card}
                  alt={currentImg?.alt_text || trip.title}
                  loading="eager"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />

                <span className="absolute top-4 right-4 px-2.5 py-1 rounded-md bg-slate-900/75 text-white text-xs font-semibold tabular-nums">
                  {activeImageIdx + 1}/{gallery.length}
                </span>

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveImageIdx((prev) => (prev - 1 + gallery.length) % gallery.length)
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
                      aria-label="Image précédente"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((prev) => (prev + 1) % gallery.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
                      aria-label="Image suivante"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-semibold backdrop-blur-xs transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Voir la galerie en plein écran</span>
                </button>
              </div>

              {gallery.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {gallery.map((img, idx) => (
                    <button
                      key={img.id ?? idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-24 aspect-video rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                        idx === activeImageIdx
                          ? 'border-[#2C6289] ring-2 ring-[#2C6289]/20'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={img.url_thumb || img.url_card}
                        alt={img.alt_text || `${trip.title} miniature ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Informations générales */}
            <div className="space-y-3.5 sm:space-y-5 min-w-0">
              <div className="space-y-1.5 sm:space-y-2.5">
                {trip.category_title && (
                  <p className="text-xs font-bold text-[#2C6289]">{trip.category_title}</p>
                )}

                <h1
                  className={`font-display font-extrabold w-full ${getMobileTripDetailTitleClasses(trip.title)} max-md:tracking-[-0.018em] max-md:break-normal max-md:[hyphens:none] max-md:[overflow-wrap:normal] md:text-4xl md:leading-tight md:tracking-normal text-slate-900`}
                >
                  {isMobile ? formatFrenchTripTitle(trip.title) : trip.title}
                </h1>
              </div>

              {trip.itinerary_steps.length > 0 && (
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs overflow-x-auto sm:overflow-visible no-scrollbar flex-nowrap sm:flex-wrap pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0">
                  <span className="inline-flex items-center gap-1 text-slate-500 font-medium shrink-0 whitespace-nowrap">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    Itinéraire :
                  </span>
                  {trip.itinerary_steps.map((step, idx) => (
                    <div key={`${step}-${idx}`} className="inline-flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                          idx === 0
                            ? 'bg-[#EDF3F7] text-[#2C6289] border border-sky-200'
                            : 'bg-slate-50 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {idx + 1}. {step}
                      </span>
                      {idx < trip.itinerary_steps.length - 1 && (
                        <span className="text-slate-300 shrink-0" aria-hidden="true">→</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Boîtes d'information (uniquement les champs renseignés) */}
              {(trip.duration_label.trim() ||
                primaryDepartureLabel.trim() ||
                trip.participants_range.trim() ||
                trip.departure_cities.trim()) && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  {trip.duration_label.trim() && (
                    <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        Durée
                      </p>
                      <p className="font-display font-bold text-xs sm:text-sm text-slate-900">
                        {trip.duration_label}
                      </p>
                    </div>
                  )}

                  {primaryDepartureLabel.trim() && (
                    <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                        <Calendar className="w-3.5 h-3.5" />
                        Départs
                      </p>
                      <p className="font-display font-bold text-xs sm:text-sm text-slate-900">
                        {primaryDepartureLabel}
                      </p>
                    </div>
                  )}

                  {trip.participants_range.trim() && (
                    <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                        <Users className="w-3.5 h-3.5" />
                        Taille du groupe
                      </p>
                      <p className="font-display font-bold text-xs sm:text-sm text-slate-900">
                        {trip.participants_range}
                      </p>
                    </div>
                  )}

                  {trip.departure_cities.trim() && (
                    <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                        <MapPin className="w-3.5 h-3.5" />
                        Villes de départ
                      </p>
                      <p className="font-display font-bold text-xs sm:text-sm text-slate-900">
                        {trip.departure_cities}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {trip.promo_banner_text && (
                <div className="px-4 py-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-xs sm:text-sm font-medium text-emerald-800 flex items-center gap-2.5">
                  <Tag className="w-4 h-4 text-[#109E61] shrink-0" />
                  <span>{trip.promo_banner_text}</span>
                </div>
              )}

              {upcomingDated.length > 0 && (
                <>
                  {/* Mobile (< 768px) : carte compacte cliquable ouvrant la fenêtre des dates */}
                  <button
                    type="button"
                    onClick={() => setDatesModalOpen(true)}
                    className="md:hidden w-full px-4 py-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] active:bg-[#EDF3F7] transition-colors flex items-center justify-between gap-3 text-left"
                    aria-haspopup="dialog"
                    aria-expanded={datesModalOpen}
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4 text-[#2C6289]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500 leading-tight">
                          Prochain départ
                        </p>
                        <p className="font-display font-bold text-[13px] text-slate-900 leading-snug truncate tabular-nums">
                          {mobileDepartureSummary}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>

                  {/* Tablet & Desktop (>= 768px) : affichage original inchangé */}
                  <div className="hidden md:block p-4 rounded-xl border border-slate-200/80 bg-[#F8FAFC] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Calendar className="w-3.5 h-3.5 text-[#2C6289]" />
                        <span>Prochaines dates de départ</span>
                      </p>
                      {recurrenceText && (
                        <span className="text-[11px] font-medium text-[#2C6289]">
                          {recurrenceText}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {visibleDated.map((dep, idx) => {
                        const fr = formatDateFr(dep.departure_date);
                        return (
                          <span
                            key={dep.id ?? `${dep.departure_date}-${idx}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 tabular-nums"
                          >
                            {fr}
                          </span>
                        );
                      })}
                      {upcomingDated.length > 8 && (
                        <button
                          type="button"
                          onClick={() => setShowAllDates((prev) => !prev)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#2C6289] hover:bg-[#EDF3F7] transition-colors"
                        >
                          {showAllDates
                            ? 'Réduire'
                            : `+ ${upcomingDated.length - 8} autre${upcomingDated.length - 8 > 1 ? 's' : ''} date${upcomingDated.length - 8 > 1 ? 's' : ''}`}
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Présentation du voyage */}
            {(trip.full_description.trim() || trip.short_description.trim()) && (
              <section className="space-y-2.5 sm:space-y-3 sm:pt-2">
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Présentation du voyage
                </h2>
                <p className="text-sm sm:text-[15.5px] text-slate-600 leading-relaxed whitespace-pre-line">
                  {trip.full_description.trim() ? trip.full_description : trip.short_description}
                </p>
              </section>
            )}

            {/* Points forts */}
            {trip.highlights.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Les points forts
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {trip.highlights.map((hl, idx) => (
                    <div
                      key={hl.id ?? idx}
                      className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200/80 bg-white text-xs sm:text-sm text-slate-700"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#109E61] shrink-0" />
                      <span>{hl.label}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Formules & Tarifs */}
            {trip.packages.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Formules &amp; Tarifs
                </h2>
                <div className="space-y-2.5">
                  {trip.packages.map((pkg, idx) => {
                    const pkgKey = pkg.id != null ? String(pkg.id) : `idx-${idx}`;
                    const isSelected = selectedPackage?.id === pkg.id;
                    const isExpanded = expandedPackageKeys.includes(pkgKey);
                    const saving =
                      pkg.old_price && pkg.old_price > pkg.price ? pkg.old_price - pkg.price : 0;
                    const hasOldPrice = Boolean(pkg.old_price && pkg.old_price > pkg.price);
                    const hasDescription = Boolean(pkg.description && pkg.description.trim());
                    const hasServices = Boolean(
                      pkg.included_services && pkg.included_services.trim()
                    );
                    const hasConditions = Boolean(pkg.conditions && pkg.conditions.trim());
                    const hasAnyDetails = hasDescription || hasServices || hasConditions;
                    const panelId = `package-details-${pkgKey}`;

                    const toggleExpanded = () => {
                      setExpandedPackageKeys((prev) =>
                        prev.includes(pkgKey)
                          ? prev.filter((k) => k !== pkgKey)
                          : [...prev, pkgKey]
                      );
                    };

                    return (
                      <div
                        key={pkgKey}
                        className={`rounded-2xl border transition-colors overflow-hidden ${
                          isSelected
                            ? 'border-[#2C6289] bg-[#F4F7FA] ring-1 ring-[#2C6289]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        {/* En-tête compact : clic = ouvrir / refermer les détails */}
                        <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPackageId(pkg.id ?? null)}
                            aria-label={`Sélectionner la formule ${pkg.name}`}
                            aria-pressed={isSelected}
                            title={`Sélectionner ${pkg.name}`}
                            className="shrink-0 p-1 -m-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C6289]/50"
                          >
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                                isSelected
                                  ? 'border-[#2C6289] bg-[#2C6289]'
                                  : 'border-slate-300 bg-white hover:border-[#2C6289]/60'
                              }`}
                            >
                              {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={toggleExpanded}
                            aria-expanded={isExpanded}
                            aria-controls={panelId}
                            className="flex-1 min-w-0 flex items-center justify-between gap-2.5 sm:gap-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C6289]/40 rounded-lg"
                          >
                            <div className="min-w-0 flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <span className="font-display font-bold text-sm sm:text-[15px] text-slate-900">
                                {pkg.name}
                              </span>
                              {pkg.is_default && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] sm:text-[10.5px] font-semibold">
                                  Par défaut
                                </span>
                              )}
                              {isSelected && (
                                <span className="px-2 py-0.5 rounded bg-[#EDF3F7] text-[#2C6289] text-[10px] sm:text-[10.5px] font-semibold">
                                  Sélectionnée
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                              <div className="text-right">
                                <div className="flex items-baseline justify-end gap-1 leading-none">
                                  <span className="font-display font-extrabold text-base sm:text-lg text-slate-900 tabular-nums">
                                    {formatMad(pkg.price)}
                                  </span>
                                  <span className="text-[11px] sm:text-xs font-bold text-slate-600">
                                    MAD
                                  </span>
                                </div>
                                {hasOldPrice && (
                                  <div className="text-[11px] text-slate-400 line-through tabular-nums mt-0.5 leading-none">
                                    {formatMad(pkg.old_price!)} MAD
                                  </div>
                                )}
                              </div>

                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform duration-300 ease-out shrink-0 ${
                                  isExpanded ? 'rotate-180 text-[#2C6289]' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        </div>

                        {/* Détails déroulants (Accordion fluide, masqués par défaut) */}
                        <div
                          id={panelId}
                          aria-hidden={!isExpanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                            isExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="px-4 pb-4 pt-3 sm:px-5 sm:pb-4 border-t border-slate-200/70 space-y-2.5 ml-0 sm:ml-8">
                              {hasDescription && (
                                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">
                                  {pkg.description}
                                </p>
                              )}
                              {hasServices && (
                                <div className="space-y-1">
                                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                    Prestations incluses
                                  </p>
                                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">
                                    {pkg.included_services}
                                  </p>
                                </div>
                              )}
                              {hasConditions && (
                                <p className="text-[11.5px] text-slate-500 leading-relaxed whitespace-pre-line">
                                  <span className="font-semibold text-slate-600">Conditions : </span>
                                  {pkg.conditions}
                                </p>
                              )}
                              {!hasAnyDetails && (
                                <p className="text-xs text-slate-400 italic">
                                  Aucun détail supplémentaire renseigné pour cette formule.
                                </p>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                {saving > 0 ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#109E61] text-[11px] font-bold tabular-nums">
                                    Économie : -{formatMad(saving)} MAD
                                  </span>
                                ) : (
                                  <span />
                                )}

                                <button
                                  type="button"
                                  tabIndex={isExpanded ? 0 : -1}
                                  onClick={() => setSelectedPackageId(pkg.id ?? null)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    isSelected
                                      ? 'bg-[#2C6289]/10 text-[#2C6289] cursor-default'
                                      : 'bg-[#2C6289] text-white hover:bg-[#234F6F]'
                                  }`}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Formule sélectionnée</span>
                                    </>
                                  ) : (
                                    <span>Sélectionner cette formule</span>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Programme du voyage (texte libre ou reprise de l'ancien format jour par jour) */}
            {(trip.program_text ?? '').trim() ? (
              <section className="space-y-3">
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Programme du voyage
                </h2>
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {trip.program_text}
                </div>
              </section>
            ) : trip.itinerary_days.length > 0 ? (
              <section className="space-y-4">
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Programme du voyage
                </h2>

                <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-sky-100">
                  {trip.itinerary_days.map((day, idx) => (
                    <div key={day.id ?? idx} className="relative space-y-2">
                      <span className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-white border-[3px] border-[#2C6289]" />
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-xs font-bold text-[#2C6289] uppercase tracking-wider">
                          Jour {day.day_number}
                        </span>
                        <h3 className="font-display font-bold text-[15.5px] text-slate-900">
                          {day.title}
                        </h3>
                      </div>
                      {day.description && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                          {day.description}
                        </p>
                      )}
                      {day.activities.length > 0 && (
                        <ul className="flex flex-wrap gap-2 pt-1">
                          {day.activities.map((act, aIdx) => (
                            <li
                              key={aIdx}
                              className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200/80 text-[11.5px] text-slate-600"
                            >
                              {act}
                            </li>
                          ))}
                        </ul>
                      )}
                      {day.image_url && (
                        <div className="mt-2 max-w-md aspect-[16/9] rounded-xl overflow-hidden bg-slate-100">
                          <SafeImage
                            src={day.image_url}
                            alt={day.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Blocs de contenu réutilisables */}
            {trip.sections.map((sec) => renderCustomSection(sec))}

            {/* Services inclus / Non inclus (uniquement les colonnes renseignées) */}
            {(trip.inclusions.length > 0 || trip.exclusions.length > 0) && (
              <section
                className={`grid grid-cols-1 gap-4 ${
                  trip.inclusions.length > 0 && trip.exclusions.length > 0
                    ? 'md:grid-cols-2'
                    : ''
                }`}
              >
                {trip.inclusions.length > 0 && (
                  <div className="p-5 rounded-2xl border border-emerald-200/90 bg-emerald-50/40 space-y-3">
                    <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#109E61]" />
                      <span>Ce qui est inclus</span>
                    </h2>
                    <ul className="space-y-2">
                      {trip.inclusions.map((inc, idx) => (
                        <li
                          key={inc.id ?? idx}
                          className="flex items-start gap-2 text-xs sm:text-sm text-slate-700"
                        >
                          <Check className="w-4 h-4 text-[#109E61] shrink-0 mt-0.5" />
                          <span>{inc.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {trip.exclusions.length > 0 && (
                  <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                    <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-slate-500" />
                      <span>Non inclus</span>
                    </h2>
                    <ul className="space-y-2">
                      {trip.exclusions.map((exc, idx) => (
                        <li
                          key={exc.id ?? idx}
                          className="flex items-start gap-2 text-xs sm:text-sm text-slate-600"
                        >
                          <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          <span>{exc.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* Politique d'annulation (Accordéon fermé par défaut sur mobile et desktop) */}
            {trip.cancellation_policy && (
              <section className="rounded-2xl border border-amber-200/80 bg-amber-50/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setCancellationOpen((prev) => !prev)}
                  aria-expanded={cancellationOpen}
                  aria-controls="cancellation-policy-panel"
                  className="w-full px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                >
                  <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Politique d&apos;annulation</span>
                  </h2>
                  <ChevronDown
                    className={`w-4 h-4 text-amber-700/80 shrink-0 transition-transform duration-300 ease-out ${
                      cancellationOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id="cancellation-policy-panel"
                  aria-hidden={!cancellationOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    cancellationOpen
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-4 pb-4 pt-2.5 sm:px-5 sm:pb-5 border-t border-amber-200/60 text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">
                      {trip.cancellation_policy}
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Carte de réservation latérale sticky (Desktop uniquement) */}
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-28">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 space-y-4">
              <span className="inline-block px-3 py-1 rounded-md bg-[#EDF3F7] text-[#2C6289] text-xs font-semibold">
                {FR_LOCALE.labels.bookingRequest}
              </span>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-display font-extrabold text-3xl text-slate-900 tabular-nums">
                  {formatMad(activePrice)}
                </span>
                <span className="text-sm font-bold text-slate-700">MAD</span>
                <span className="text-xs text-slate-500">par personne</span>
                {activeOldPrice && activeOldPrice > activePrice && (
                  <span className="text-xs text-slate-400 line-through tabular-nums">
                    {formatMad(activeOldPrice)} MAD
                  </span>
                )}
              </div>

              {selectedPackage && (
                <p className="text-xs text-slate-600">
                  Formule souhaitée :{' '}
                  <span className="font-semibold text-[#2C6289]">{selectedPackage.name}</span>
                </p>
              )}

              <p className="text-xs text-slate-400 leading-relaxed">
                {FR_LOCALE.labels.noOnlinePaymentNote}
              </p>

              <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                {trip.duration_label.trim() && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{trip.duration_label}</span>
                  </div>
                )}
                {primaryDepartureLabel.trim() && (
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{primaryDepartureLabel}</span>
                  </div>
                )}
                {trip.departure_cities.trim() && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{trip.departure_cities}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#109E61] shrink-0" />
                  <span>{FR_LOCALE.labels.freePreBooking}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="w-full py-3 px-4 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{FR_LOCALE.labels.requestBookingCta}</span>
                </button>

                {waDirectUrl ? (
                  <a
                    href={waDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{FR_LOCALE.labels.reserveWhatsapp}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBookingOpen(true)}
                    className="w-full py-3 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{FR_LOCALE.labels.reserveWhatsapp}</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Séjours similaires (Pleine largeur sous la grille sticky pour éviter tout chevauchement) */}
        {similarTrips.length > 0 && (
          <section className="mt-10 pt-8 sm:mt-16 sm:pt-12 border-t border-slate-100 space-y-4 sm:space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-slate-900">
                Séjours similaires
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/sejours')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#2C6289] hover:underline"
              >
                <span>{FR_LOCALE.labels.seeAllTrips}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarTrips.map((sim) => (
                <DetailedSimilarTripCard
                  key={sim.id}
                  trip={sim}
                  siteSettings={siteSettings}
                  onOpenTrip={onOpenTrip}
                  onRequestBooking={onRequestBookingCard}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Barre d'action fixe mobile compacte avec zone de sécurité */}
      <div
        data-mobile-booking-bar
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="min-w-0">
          <div className="flex items-baseline gap-1 leading-tight">
            <span className="font-display font-extrabold text-base text-slate-900 tabular-nums">
              {formatMad(activePrice)}
            </span>
            <span className="text-[11px] font-bold text-slate-600">MAD</span>
          </div>
          {selectedPackage && (
            <p className="text-[10.5px] leading-tight text-slate-500 truncate max-w-[160px] mt-0.5">
              {selectedPackage.name}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {waDirectUrl && (
            <a
              href={waDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-9 h-9 rounded-xl bg-[#109E61] active:bg-[#0D8A54] text-white flex items-center justify-center transition-colors"
              aria-label={FR_LOCALE.labels.reserveWhatsapp}
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setBookingOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-[#2C6289] active:bg-[#234F6F] text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            Demander
          </button>
        </div>
      </div>

      <LightboxModal
        images={gallery}
        activeIndex={activeImageIdx}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        onChangeIndex={setActiveImageIdx}
      />

      <BookingModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        siteSettings={siteSettings}
        trip={trip}
        initialPackageId={selectedPackage?.id ?? null}
      />

      {/* Popup mobile des dates de départ disponibles */}
      {datesModalOpen && upcomingDated.length > 0 && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-dates-dialog-title"
          onClick={() => setDatesModalOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] bg-white rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 shrink-0">
              <div className="min-w-0">
                <h2
                  id="mobile-dates-dialog-title"
                  className="font-display font-bold text-sm text-slate-900 flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-[#2C6289] shrink-0" />
                  <span>Dates de départ disponibles</span>
                </h2>
                <p className="text-[11px] text-[#2C6289] font-medium mt-0.5 truncate">
                  {recurrenceText
                    ? `${recurrenceText} · ${upcomingDated.length} date${upcomingDated.length > 1 ? 's' : ''}`
                    : `${upcomingDated.length} date${upcomingDated.length > 1 ? 's' : ''} disponible${upcomingDated.length > 1 ? 's' : ''}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDatesModalOpen(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full bg-slate-100 active:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-4 flex-1">
              <div className="grid grid-cols-2 gap-2">
                {upcomingDated.map((dep, idx) => (
                  <span
                    key={dep.id ?? `${dep.departure_date}-${idx}`}
                    className="px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-xs font-semibold text-slate-800 tabular-nums text-center"
                  >
                    {formatDateFr(dep.departure_date)}
                  </span>
                ))}
              </div>
            </div>

            <div className="px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setDatesModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#2C6289] active:bg-[#234F6F] text-white text-xs font-semibold transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
