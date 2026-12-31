import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  HelpCircle,
  History,
  Instagram,
  Leaf,
  MapPin,
  MessageCircle,
  Mountain,
  Palmtree,
  PenLine,
  Phone,
  Quote,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { HorizontalSectionRow } from '../components/HorizontalSectionRow';
import { PriceRangeSlider } from '../components/PriceRangeSlider';
import { PrivateTripModal } from '../components/PrivateTripModal';
import { ReviewModal } from '../components/ReviewModal';
import { SafeImage } from '../components/SafeImage';
import {
  TeamMemberAvatar,
  TeamMemberModal,
  getSafeExternalInstagramUrl,
} from '../components/TeamMemberModal';
import { TestimonialAvatar } from '../components/TestimonialAvatar';
import {
  DiscoveryBannerCard,
  FeaturedTripCompactCard,
  StandardTripCard,
} from '../components/TripCards';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_HOMEPAGE_SETTINGS,
  DEMO_HERO_FALLBACK_IMAGE,
  OFFICIAL_PRIMARY_WHATSAPP,
} from '../../shared/defaults';
import { getSafeInstagramPostUrl } from '../../shared/instagram';
import { FR_LOCALE } from '../i18n/fr';
import type { BootstrapData, TeamMember, TripSummary } from '../types/travel';
import {
  buildWhatsAppUrl,
  clearRecentlyViewedTrips,
  formatFrenchTripTitle,
  formatMad,
  getRecentlyViewedTrips,
  sanitizeHref,
} from '../utils/format';
import { useIsMobileViewport } from '../utils/useIsMobileViewport';

interface HomePageProps {
  bootstrap: BootstrapData;
  allPublishedTrips: TripSummary[];
  onOpenTrip: (slug: string) => void;
  onNavigate: (path: string) => void;
}

export function HomePage({
  bootstrap,
  allPublishedTrips,
  onOpenTrip,
  onNavigate,
}: HomePageProps) {
  const {
    siteSettings,
    homepageSettings,
    homepageSections,
    customSections = [],
    customSectionsTableReady = false,
    categories,
    testimonials,
    team,
    faqs,
    instagram,
    totalPublishedTrips,
  } = bootstrap;

  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [recentTrips, setRecentTrips] = useState<TripSummary[]>([]);
  const isMobile = useIsMobileViewport();
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<number | null>(faqs[0]?.id ?? null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [privateModalOpen, setPrivateModalOpen] = useState(false);
  const [selectedTeamMember, setSelectedTeamMember] = useState<TeamMember | null>(null);
  const PRICE_FILTER_MIN = 0;
  const PRICE_FILTER_MAX = 10000;
  const [mobileFilterQuery, setMobileFilterQuery] = useState('');
  const [mobileFilterRegion, setMobileFilterRegion] = useState('');
  const [mobileFilterCategory, setMobileFilterCategory] = useState<string>('all');
  const [mobileFilterMinPrice, setMobileFilterMinPrice] = useState<number>(PRICE_FILTER_MIN);
  const [mobileFilterMaxPrice, setMobileFilterMaxPrice] = useState<number>(PRICE_FILTER_MAX);
  const [mobilePricePanelOpen, setMobilePricePanelOpen] = useState(false);
  const [mobileResultsVisible, setMobileResultsVisible] = useState(false);
  const filteredResultsRef = useRef<HTMLDivElement | null>(null);
  const testimonialsTrackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRecentTrips(getRecentlyViewedTrips());
  }, []);

  const featuredTrips = allPublishedTrips.filter((t) => t.is_featured);
  const heroSlides = (featuredTrips.length > 0 ? featuredTrips : allPublishedTrips).slice(0, 3);
  const currentHeroSlide = heroSlides[heroSlideIndex % Math.max(1, heroSlides.length)];

  const weeklyTrips = allPublishedTrips.filter((t) => t.is_weekly);
  const specialOfferTrips = allPublishedTrips.filter((t) => t.is_special_offer);

  const showcaseCategory =
    categories.find((c) => c.id === homepageSettings.category_showcase_id) ?? categories[1] ?? categories[0];
  const showcaseTrips = showcaseCategory
    ? allPublishedTrips.filter((t) => t.category_id === showcaseCategory.id)
    : allPublishedTrips;
  const displayShowcaseTrips = (showcaseTrips.length >= 2 ? showcaseTrips : allPublishedTrips).slice(0, 6);

  const averageRating =
    testimonials.length > 0
      ? (testimonials.reduce((acc, t) => acc + t.rating, 0) / testimonials.length).toFixed(1)
      : '5.0';

  const scrollToTestimonial = (targetIdx: number) => {
    if (testimonials.length === 0) return;
    const bounded = ((targetIdx % testimonials.length) + testimonials.length) % testimonials.length;
    setActiveTestimonialIdx(bounded);
    const track = testimonialsTrackRef.current;
    if (!track) return;
    const child = track.children[bounded] as HTMLElement | undefined;
    if (child) {
      track.scrollTo({
        left: child.offsetLeft,
        behavior: 'smooth',
      });
    }
  };

  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const whatsappFaqUrl = buildWhatsAppUrl(
    siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP,
    `Bonjour ${agencyName}, j'ai une question concernant l'un de vos voyages.`
  );

  const orderedSections = [
    ...(homepageSections.length > 0 ? homepageSections : DEFAULT_HOMEPAGE_SECTIONS),
  ].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  const publishedTripMap = new Map<number, TripSummary>();
  for (const t of allPublishedTrips) {
    publishedTripMap.set(t.id, t);
  }

  const activeCustomSections = customSectionsTableReady
    ? [...customSections]
        .filter((s) => s.is_active)
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((s) => {
          const hydratedTrips =
            Array.isArray(s.trips) && s.trips.length > 0
              ? s.trips.filter((t) => t.status === 'published')
              : (s.trip_ids ?? [])
                  .map((tid) => publishedTripMap.get(tid))
                  .filter((t): t is TripSummary => Boolean(t));
          return { ...s, resolvedTrips: hydratedTrips };
        })
        .filter((s) => s.resolvedTrips.length > 0)
    : [];

  const safeStats =
    Array.isArray(homepageSettings.stats) && homepageSettings.stats.length > 0
      ? homepageSettings.stats
      : DEFAULT_HOMEPAGE_SETTINGS.stats;
  const safeWhyItems =
    Array.isArray(homepageSettings.why_items) && homepageSettings.why_items.length > 0
      ? homepageSettings.why_items
      : DEFAULT_HOMEPAGE_SETTINGS.why_items;
  const safePillars =
    Array.isArray(homepageSettings.pillars) && homepageSettings.pillars.length > 0
      ? homepageSettings.pillars
      : DEFAULT_HOMEPAGE_SETTINGS.pillars;

  const mobileLinkedCategories = categories.filter((cat) =>
    allPublishedTrips.some((t) => t.category_id === cat.id)
  );
  const mobileHasPopularTrips = allPublishedTrips.some((t) => t.is_popular || t.is_featured);

  const mobileFilterRegions = Array.from(
    new Set(
      allPublishedTrips
        .map((t) => (t.region || '').trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  const mobileIsPriceFiltered =
    mobileFilterMinPrice > PRICE_FILTER_MIN || mobileFilterMaxPrice < PRICE_FILTER_MAX;

  const mobileFilteredTrips = allPublishedTrips.filter((t) => {
    if (mobileFilterCategory === 'popular' && !(t.is_popular || t.is_featured)) return false;
    if (mobileFilterCategory !== 'all' && mobileFilterCategory !== 'popular') {
      const matchedCat = categories.find((c) => c.slug === mobileFilterCategory);
      if (matchedCat && t.category_id !== matchedCat.id) return false;
    }
    if (mobileFilterRegion && (t.region || '').trim() !== mobileFilterRegion) {
      return false;
    }
    if (mobileIsPriceFiltered) {
      const defaultPkgPrice = Number(t.base_price) || 0;
      if (defaultPkgPrice < mobileFilterMinPrice || defaultPkgPrice > mobileFilterMaxPrice) {
        return false;
      }
    }
    const q = mobileFilterQuery.trim().toLowerCase();
    if (q) {
      const haystack = `${t.title} ${t.destination} ${t.region ?? ''} ${t.short_description ?? ''} ${t.category_title ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const hasSelectedFilter =
    Boolean(mobileFilterRegion) ||
    mobileIsPriceFiltered ||
    mobileFilterCategory !== 'all';

  const hasActiveMobileFilters =
    Boolean(mobileFilterQuery.trim()) || hasSelectedFilter;

  const handleShowFilteredResults = () => {
    if (mobileFilteredTrips.length === 0) return;
    setMobileResultsVisible(true);
    window.setTimeout(() => {
      filteredResultsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };

  const resetMobileFilters = () => {
    setMobileFilterQuery('');
    setMobileFilterRegion('');
    setMobileFilterCategory('all');
    setMobileFilterMinPrice(PRICE_FILTER_MIN);
    setMobileFilterMaxPrice(PRICE_FILTER_MAX);
    setMobilePricePanelOpen(false);
    setMobileResultsVisible(false);
  };

  const navigateWithMobileFilters = (overrideCategory?: string) => {
    const activeCat = overrideCategory ?? mobileFilterCategory;
    const params = new URLSearchParams();
    if (mobileFilterQuery.trim()) {
      params.set('q', mobileFilterQuery.trim());
    }
    if (mobileFilterRegion) {
      params.set('region', mobileFilterRegion);
    }
    if (activeCat === 'popular') {
      params.set('featured', '1');
    } else if (activeCat !== 'all') {
      params.set('category', activeCat);
    }
    const qs = params.toString();
    onNavigate(qs ? `/sejours?${qs}` : '/sejours');
  };

  const renderSection = (sectionKey: string) => {
    switch (sectionKey) {
      case 'hero': {
        const mobileHeroImageUrl = (homepageSettings.mobile_hero_image_url || '').trim();
        const supabaseCoastalCategoryImage =
          categories.find(
            (c) =>
              /plage|mer|côte|cote|beach|dakhla/i.test(`${c.slug} ${c.title}`) &&
              Boolean(c.image_url?.trim())
          )?.image_url?.trim() ||
          categories.find((c) => Boolean(c.image_url?.trim()))?.image_url?.trim() ||
          '';
        const mobileEffectiveImageUrl = mobileHeroImageUrl || supabaseCoastalCategoryImage;
        return (
          <div key="hero">
          <section
            className="bg-white pt-0 pb-7 md:bg-gradient-to-b md:from-[#F8FAFD] md:via-white md:to-white md:pt-12 md:pb-16 lg:pt-14 lg:pb-16 overflow-x-clip"
          >
            <div className="md:max-w-[1240px] lg:max-w-[1440px] md:mx-auto md:px-6 lg:px-8 xl:px-10 grid grid-cols-1 md:gap-10 lg:grid-cols-12 lg:gap-8 lg:items-center">
              {/* Colonne gauche : `contents` sur mobile pour superposer badge/titre/description/CTAs sur l'image et placer stats/catégories dessous */}
              <div className="contents md:block lg:col-span-6 md:min-w-0 md:space-y-6">
                {/* UNIQUE couche texte du Hero (fidèle à la référence image_8523984e.png en mobile <768px, colonne gauche d'origine dès md) */}
                <div className="col-start-1 row-start-1 relative z-10 flex flex-col items-start text-left justify-start min-h-[505px] px-4 pt-6 pb-12 space-y-3 md:static md:z-auto md:block md:min-h-0 md:px-0 md:pt-0 md:pb-0 md:space-y-6">
                  {/* Ligne supérieure : badge à gauche + note manuscrite à droite sur mobile */}
                  <div className="w-full flex items-start justify-between gap-2 md:block md:w-auto">
                    <div className="inline-flex items-center gap-1.5 self-start max-w-full px-3 py-1 rounded-full bg-white/80 backdrop-blur-[4px] border border-[#D4E2ED] text-[#2C6289] text-[10px] shadow-[0_1px_4px_rgba(15,23,42,0.04)] md:gap-2 md:px-4 md:py-1.5 md:bg-[#EFF4F8] md:backdrop-blur-none md:border-[#D2DDE6] md:text-[11.5px] md:shadow-none font-bold tracking-[0.06em] uppercase">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2C6289] shrink-0" />
                      <span className="truncate">{homepageSettings.hero_badge}</span>
                    </div>

                    {/* Note manuscrite haut-droite (mobile uniquement) */}
                    <div
                      aria-hidden="true"
                      className="md:hidden shrink-0 -rotate-[8deg] mt-0.5 mr-1 text-center select-none pointer-events-none"
                    >
                      <span className="block font-script font-bold text-[16px] leading-[0.98] text-[#1E293B]">
                        Le Maroc
                        <br />
                        vous attend !
                      </span>
                      <svg
                        viewBox="0 0 74 8"
                        fill="none"
                        className="w-[62px] h-[7px] mx-auto -mt-0.5 text-[#2E6B94]"
                      >
                        <path
                          d="M2 5.5C22 2 50 1.8 72 4.2"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Titre principal 3 lignes (exact proportions référence sur mobile, intact dès md) */}
                  <h1 className="font-display font-extrabold text-[clamp(1.52rem,7.8vw,2.18rem)] leading-[1.1] tracking-[-0.025em] text-[#142131] pt-0.5 md:pt-0 md:text-[#0B172A] md:text-[clamp(2.2rem,4.35vw,3.8rem)] md:leading-[1.08] md:max-w-[650px]">
                    Voyagez en groupe
                    <br className="md:hidden lg:inline" />{' '}
                    <span className="text-[#2E709B] whitespace-nowrap md:whitespace-normal md:text-[#2C6289]">
                      <span className="md:hidden">et Créez des souvenirs</span>
                      <span className="hidden md:inline">et créez des souvenirs</span>
                    </span>
                    <br className="md:hidden lg:inline" />{' '}
                    avec Smart Orga
                  </h1>

                  {/* Sous-titre uppercase (remplace la longue description sur mobile < 768px) */}
                  <div className="md:hidden pt-0.5 space-y-0.5">
                    <p className="text-[9.5px] font-semibold tracking-[0.12em] uppercase text-[#334155] leading-snug">
                      Destinations authentiques
                    </p>
                    <p className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.12em] uppercase text-[#334155] leading-snug">
                      <span className="w-4 h-[1.25px] bg-[#334155] shrink-0" aria-hidden="true" />
                      <span>Expériences inoubliables</span>
                    </p>
                  </div>

                  {/* 3 points forts avec icônes & séparateurs verticaux (mobile < 768px uniquement) */}
                  <div className="md:hidden grid grid-cols-3 divide-x divide-slate-300/80 pt-1 w-full max-w-[228px]">
                    <div className="flex flex-col items-center text-center gap-0.5 pr-1.5">
                      <Mountain className="w-[15px] h-[15px] text-[#3B6E8C]" strokeWidth={1.6} />
                      <span className="text-[8px] font-semibold tracking-[0.03em] leading-[1.2] text-[#243B53] uppercase">
                        Nature
                        <br />
                        &amp; Aventure
                      </span>
                    </div>
                    <div className="flex flex-col items-center text-center gap-0.5 px-1.5">
                      <Users className="w-[15px] h-[15px] text-[#3B6E8C]" strokeWidth={1.6} />
                      <span className="text-[8px] font-semibold tracking-[0.03em] leading-[1.2] text-[#243B53] uppercase">
                        Voyages
                        <br />
                        en groupe
                      </span>
                    </div>
                    <div className="flex flex-col items-center text-center gap-0.5 pl-1.5">
                      <Palmtree className="w-[15px] h-[15px] text-[#3B6E8C]" strokeWidth={1.6} />
                      <span className="text-[8px] font-semibold tracking-[0.03em] leading-[1.2] text-[#243B53] uppercase">
                        Découverte
                        <br />
                        &amp; Culture
                      </span>
                    </div>
                  </div>

                  {/* Paragraphe descriptif : masqué sur mobile < 768px, conservé intégralement sur tablette & desktop */}
                  <p className="hidden md:block text-[16px] lg:text-[15.5px] text-slate-600 font-normal leading-[1.68] max-w-[530px] lg:max-w-[630px]">
                    {homepageSettings.hero_description}
                  </p>

                  {/* Deux boutons pilules compacts alignés à gauche sur mobile, layout d'origine dès md */}
                  <div className="flex flex-col gap-2 pt-3 w-full max-w-[198px] md:flex-row md:flex-wrap md:items-center md:gap-3 md:pt-1 md:w-auto md:max-w-none">
                    <button
                      type="button"
                      onClick={() => onNavigate('/sejours')}
                      className="w-full justify-center px-4 py-2.5 rounded-full bg-[#2C729B] hover:bg-[#234F6F] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_16px_-2px_rgba(44,98,137,0.34)] transition-colors whitespace-nowrap md:w-auto md:justify-start md:px-6 md:py-3.5 md:rounded-xl md:bg-[#2C6289] md:text-[14.5px] md:gap-2.5 md:shadow-sm"
                    >
                      <span>{homepageSettings.hero_primary_cta_label}</span>
                      <ArrowRight className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('/sejours?popular=1')}
                      className="w-full justify-center px-4 py-2.5 rounded-full border border-slate-200/80 bg-white/95 hover:bg-white text-[#0F172A] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_4px_14px_-2px_rgba(15,23,42,0.09)] transition-colors whitespace-nowrap md:w-auto md:justify-start md:px-6 md:py-3.5 md:rounded-xl md:border-slate-200 md:bg-white md:hover:bg-slate-50 md:text-slate-800 md:text-[14.5px] md:shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                    >
                      <Sparkles className="w-3.5 h-3.5 md:w-4 md:h-4 text-amber-500 shrink-0" />
                      <span className="md:hidden">Voyages Populaires</span>
                      <span className="hidden md:inline">{homepageSettings.hero_secondary_cta_label}</span>
                    </button>
                  </div>

                  {/* Note manuscrite bas-gauche (mobile uniquement) */}
                  <div
                    aria-hidden="true"
                    className="md:hidden pt-3 pl-1 -rotate-[6deg] select-none pointer-events-none"
                  >
                    <span className="block font-script font-bold text-[15px] leading-[1.02] text-[#1E293B]">
                      Plus qu&apos;un voyage,
                      <br />
                      une histoire à partager !
                    </span>
                    <svg
                      viewBox="0 0 112 8"
                      fill="none"
                      className="w-[100px] h-[7px] -mt-0.5 text-[#2E6B94]"
                    >
                      <path
                        d="M2 5.5C34 2.2 76 1.8 110 4.6"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>

                {/* Bloc sous le Hero : carte de recherche/filtres sur mobile (<768px, fidèle à la référence) ; chiffres clés & catégories dès md */}
                <div className="bg-white px-4 pt-2 pb-2 md:bg-transparent md:px-0 md:pt-0 md:pb-0 md:space-y-6">
                  {/* Carte de recherche et filtres (Mobile uniquement < 768px) */}
                  <div className="md:hidden bg-white rounded-[20px] border border-slate-200/80 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] p-3.5 space-y-3">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleShowFilteredResults();
                      }}
                      className="relative"
                    >
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={mobileFilterQuery}
                        onChange={(e) => setMobileFilterQuery(e.target.value)}
                        placeholder="Ex : Bivouac, Cascades, Kitesurf, Trek..."
                        aria-label="Rechercher un voyage"
                        className="w-full h-11 pl-10 pr-4 rounded-full border border-slate-200 bg-white text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2C6289] focus:ring-2 focus:ring-[#2C6289]/15 transition-colors"
                      />
                    </form>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={mobileFilterRegion}
                          onChange={(e) => setMobileFilterRegion(e.target.value)}
                          aria-label="Filtrer par région"
                          className="w-full h-9 pl-8 pr-6 rounded-full border border-slate-200 bg-white text-[12px] font-medium text-slate-700 appearance-none truncate focus:outline-none focus:border-[#2C6289]"
                        >
                          <option value="">Toutes les régions</option>
                          {mobileFilterRegions.map((reg) => (
                            <option key={reg} value={reg}>
                              {reg}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <button
                        type="button"
                        onClick={() => setMobilePricePanelOpen((prev) => !prev)}
                        aria-expanded={mobilePricePanelOpen}
                        className={`shrink-0 h-9 px-3 rounded-full border text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          mobileIsPriceFiltered || mobilePricePanelOpen
                            ? 'border-[#2C6289] bg-[#EDF3F7] text-[#2C6289]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#2C6289] shrink-0" />
                        <span className="tabular-nums truncate">
                          {!mobileIsPriceFiltered
                            ? 'Filtrer par prix'
                            : mobileFilterMinPrice === PRICE_FILTER_MIN
                              ? `≤ ${formatMad(mobileFilterMaxPrice)} MAD`
                              : mobileFilterMaxPrice === PRICE_FILTER_MAX
                                ? `≥ ${formatMad(mobileFilterMinPrice)} MAD`
                                : `${formatMad(mobileFilterMinPrice)}–${formatMad(mobileFilterMaxPrice)} MAD`}
                        </span>
                      </button>
                    </div>

                    {mobilePricePanelOpen && (
                      <div className="pt-0.5">
                        <PriceRangeSlider
                          min={PRICE_FILTER_MIN}
                          max={PRICE_FILTER_MAX}
                          step={100}
                          minValue={mobileFilterMinPrice}
                          maxValue={mobileFilterMaxPrice}
                          onChange={(nextMin, nextMax) => {
                            setMobileFilterMinPrice(nextMin);
                            setMobileFilterMaxPrice(nextMax);
                          }}
                          onReset={() => {
                            setMobileFilterMinPrice(PRICE_FILTER_MIN);
                            setMobileFilterMaxPrice(PRICE_FILTER_MAX);
                          }}
                        />
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-x-1 min-[400px]:gap-x-1.5 gap-y-2">
                      <button
                        type="button"
                        onClick={() => setMobileFilterCategory('all')}
                        className={`px-2 py-1.5 rounded-full text-[9.5px] min-[400px]:text-[10.5px] leading-none tracking-[-0.01em] font-semibold whitespace-nowrap transition-colors ${
                          mobileFilterCategory === 'all'
                            ? 'bg-[#2C6289] text-white shadow-xs'
                            : 'bg-[#F3F6F9] text-slate-800 hover:bg-slate-200/70'
                        }`}
                      >
                        Tous les voyages
                      </button>
                      {mobileHasPopularTrips && (
                        <button
                          type="button"
                          onClick={() => setMobileFilterCategory('popular')}
                          className={`px-2 py-1.5 rounded-full text-[9.5px] min-[400px]:text-[10.5px] leading-none tracking-[-0.01em] font-medium whitespace-nowrap transition-colors ${
                            mobileFilterCategory === 'popular'
                              ? 'bg-[#2C6289] text-white font-semibold shadow-xs'
                              : 'bg-[#F3F6F9] text-slate-800 hover:bg-slate-200/70'
                          }`}
                        >
                          Populaire
                        </button>
                      )}
                      {mobileLinkedCategories.map((cat) => {
                        const active = mobileFilterCategory === cat.slug;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setMobileFilterCategory(cat.slug)}
                            className={`px-2 py-1.5 rounded-full text-[9.5px] min-[400px]:text-[10.5px] leading-none tracking-[-0.01em] font-medium whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-[#2C6289] text-white font-semibold shadow-xs'
                                : 'bg-[#F3F6F9] text-slate-800 hover:bg-slate-200/70'
                            }`}
                          >
                            {cat.title}
                          </button>
                        );
                      })}
                    </div>

                    {hasSelectedFilter && (
                      <div className="pt-1 flex sm:justify-end">
                        <button
                          type="button"
                          disabled={mobileFilteredTrips.length === 0}
                          onClick={handleShowFilteredResults}
                          aria-disabled={mobileFilteredTrips.length === 0}
                          className={`group w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl border text-[12.5px] font-semibold inline-flex items-center justify-between sm:justify-center gap-2.5 transition-all duration-150 ${
                            mobileFilteredTrips.length > 0
                              ? 'bg-[#EDF3F7] border-[#2C6289]/30 text-[#2C6289] hover:bg-[#E1ECF3] hover:border-[#2C6289]/50 active:scale-[0.985] active:bg-[#D7E6F0] cursor-pointer shadow-[0_1px_2px_rgba(44,98,137,0.08)]'
                              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {mobileFilteredTrips.length > 0 ? (
                            <>
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <span className="px-2 py-0.5 rounded-full bg-[#2C6289] text-white text-[11px] font-bold tabular-nums leading-none shrink-0">
                                  {mobileFilteredTrips.length}
                                </span>
                                <span className="truncate">
                                  Voir les résultats
                                </span>
                              </span>
                              <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                            </>
                          ) : (
                            <span className="w-full text-center">0 voyage trouvé</span>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Chiffres clés (tablette & desktop >= 768px inchangés) */}
                  <div className="hidden md:grid grid-cols-3 border-t border-slate-100 pt-5 pb-0 mt-1 gap-6 max-w-[560px]">
                    {safeStats.map((st, idx) => {
                      const iconStyles =
                        st.tone === 'emerald'
                          ? 'bg-[#ECFDF5] text-[#109E61]'
                          : st.tone === 'amber'
                            ? 'bg-[#FFFBEB] text-[#D97706]'
                            : 'bg-[#EDF3F7] text-[#2C6289]';
                      const IconComp =
                        st.tone === 'emerald' ? Award : st.tone === 'amber' ? Compass : Users;
                      return (
                        <div
                          key={idx}
                          className="flex flex-row items-center text-left gap-3 min-w-0"
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconStyles}`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 w-auto">
                            <div className="font-display font-extrabold text-[17px] text-[#0B172A] tabular-nums leading-tight">
                              {st.value}
                            </div>
                            <div className="text-[12px] leading-normal text-slate-500 mt-0.5 truncate">
                              {st.label}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Raccourcis catégories (tablette & desktop >= 768px inchangés) */}
                  <div className="hidden md:block pt-1 space-y-2.5 max-w-[600px] lg:max-w-none">
                    <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-slate-400">
                      Explorer par univers :
                    </p>
                    <div className="flex flex-wrap lg:grid lg:grid-cols-[repeat(4,max-content)] gap-2">
                      {categories.length > 0
                        ? categories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => onNavigate(`/sejours?category=${cat.slug}`)}
                              className="px-3.5 lg:px-3 xl:px-3.5 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:border-[#2C6289] hover:text-[#2C6289] text-[12.5px] lg:text-[12px] xl:text-[12.5px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap max-w-full text-center"
                            >
                              {cat.title}
                            </button>
                          ))
                        : [
                            { label: 'Désert & Sahara', path: '/sejours?region=Désert' },
                            { label: 'Montagne & Atlas', path: '/sejours?region=Atlas' },
                            { label: 'Nord du Maroc', path: '/sejours?region=Nord' },
                            { label: 'Grand Sud', path: '/sejours?region=Sud' },
                          ].map((dest) => (
                            <button
                              key={dest.label}
                              type="button"
                              onClick={() => onNavigate(dest.path)}
                              className="px-3.5 lg:px-3 xl:px-3.5 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:border-[#2C6289] hover:text-[#2C6289] text-[12.5px] lg:text-[12px] xl:text-[12.5px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap max-w-full text-center"
                            >
                              {dest.label}
                            </button>
                          ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Colonne droite / Fond Hero mobile (sur mobile <768px : uniquement une photo propre sans texte intégré ; sur md+ : carrousel d'origine intact) */}
              <div className="col-start-1 row-start-1 relative w-full h-full md:col-start-auto md:row-start-auto md:h-auto lg:col-span-6 min-w-0 md:flex lg:justify-center">
                {currentHeroSlide ? (
                  <div
                    onClick={() => {
                      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                        onOpenTrip(currentHeroSlide.slug);
                      }
                    }}
                    className="group relative w-full h-full rounded-none overflow-hidden bg-[linear-gradient(135deg,#F5FAFD_0%,#E7F2FA_55%,#D8EAF5_100%)] md:bg-none md:bg-slate-900 md:cursor-pointer md:h-auto lg:max-w-[445px] xl:max-w-[485px] md:rounded-[24px] md:shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22)] md:aspect-[4/4.35]"
                  >
                    {/* Image mobile (<768px) : URL dédiée Dashboard (Supabase Storage) ou image côtière de catégorie Supabase */}
                    {mobileEffectiveImageUrl && (
                      <SafeImage
                        key={mobileEffectiveImageUrl}
                        src={mobileEffectiveImageUrl}
                        alt={homepageSettings.hero_badge || agencyName}
                        loading="eager"
                        fetchPriority="high"
                        className="md:hidden absolute inset-0 w-full h-full object-cover object-center"
                      />
                    )}
                    {/* Image carrousel (tablette & desktop >= 768px uniquement) */}
                    <SafeImage
                      src={currentHeroSlide.primary_image_large || currentHeroSlide.primary_image_card}
                      alt={currentHeroSlide.title}
                      loading="eager"
                      fetchPriority="high"
                      className="hidden md:block absolute inset-0 w-full h-full object-cover md:group-hover:scale-105 transition-transform duration-500"
                    />
                    {/* Voile directionnel doux sur mobile (lisible à gauche, image éclatante à droite) ; dégradé carte d'origine dès md */}
                    <div className="absolute inset-0 bg-[linear-gradient(96deg,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.78)_44%,rgba(255,255,255,0.2)_74%,rgba(255,255,255,0.03)_100%)] md:bg-gradient-to-t md:from-slate-950/92 md:via-slate-900/40 md:via-45% md:to-transparent" />
                    {/* Fondu blanc doux en bas du Hero mobile pour une transition fluide vers les statistiques */}
                    <div className="md:hidden absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/55 to-transparent pointer-events-none" />

                    {/* Indicateurs carrousel en haut à droite (tablette & desktop >= 768px uniquement) */}
                    {heroSlides.length > 1 && (
                      <div
                        className="hidden md:flex absolute top-4 right-4 z-20 items-center gap-1.5 bg-slate-900/45 backdrop-blur-xs px-2.5 py-1.5 rounded-full"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {heroSlides.map((slide, idx) => (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() => setHeroSlideIndex(idx)}
                            aria-label={`Afficher le séjour vedette ${idx + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === heroSlideIndex % heroSlides.length
                                ? 'w-5 bg-white'
                                : 'w-1.5 bg-white/55 hover:bg-white/85'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Flèches latérales gauche / droite (tablette & desktop uniquement) */}
                    {heroSlides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHeroSlideIndex(
                              (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
                            );
                          }}
                          aria-label="Voyage précédent"
                          className="hidden md:flex absolute left-3.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/30 hover:bg-white/50 backdrop-blur-xs text-white items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHeroSlideIndex((prev) => (prev + 1) % heroSlides.length);
                          }}
                          aria-label="Voyage suivant"
                          className="hidden md:flex absolute right-3.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/30 hover:bg-white/50 backdrop-blur-xs text-white items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    {/* Contenu bas de carte (tablette & desktop uniquement) */}
                    <div className="hidden md:block absolute inset-x-0 bottom-0 p-7 text-white space-y-2.5">
                      {currentHeroSlide.category_title && (
                        <span className="inline-block px-3 py-1 rounded-full bg-[#2C6289] text-white text-[10.5px] font-bold uppercase tracking-wider">
                          {currentHeroSlide.category_title}
                        </span>
                      )}

                      <h2 className="font-display font-extrabold text-[25px] leading-[1.2] text-white line-clamp-2">
                        {currentHeroSlide.title}
                      </h2>

                      {currentHeroSlide.short_description.trim() && (
                        <p className="text-[13.5px] text-slate-100/90 line-clamp-2 leading-relaxed">
                          {currentHeroSlide.short_description}
                        </p>
                      )}

                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-4 text-[13.5px]">
                        <span className="font-semibold text-white tabular-nums">
                          {currentHeroSlide.duration_label.trim()
                            ? `${currentHeroSlide.duration_label} · `
                            : ''}
                          {formatMad(currentHeroSlide.base_price)} MAD
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-white group-hover:translate-x-0.5 transition-transform">
                          <span>{FR_LOCALE.labels.seeProgram}</span>
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                        onNavigate('/voyage-prive');
                      }
                    }}
                    className="group relative w-full h-full rounded-none overflow-hidden bg-[linear-gradient(135deg,#F5FAFD_0%,#E7F2FA_55%,#D8EAF5_100%)] md:bg-none md:bg-slate-900 md:cursor-pointer md:h-auto lg:max-w-[445px] xl:max-w-[485px] md:rounded-[24px] md:shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22)] md:aspect-[4/4.35]"
                  >
                    {mobileEffectiveImageUrl && (
                      <SafeImage
                        src={mobileEffectiveImageUrl}
                        alt={homepageSettings.hero_badge || agencyName}
                        loading="eager"
                        fetchPriority="high"
                        className="md:hidden absolute inset-0 w-full h-full object-cover object-center"
                      />
                    )}
                    <SafeImage
                      src={DEMO_HERO_FALLBACK_IMAGE}
                      alt={`${agencyName} — Découvrez le Maroc`}
                      loading="eager"
                      fetchPriority="high"
                      className="hidden md:block absolute inset-0 w-full h-full object-cover md:group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-[linear-gradient(96deg,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.78)_44%,rgba(255,255,255,0.2)_74%,rgba(255,255,255,0.03)_100%)] md:bg-gradient-to-t md:from-slate-950/92 md:via-slate-900/40 md:via-45% md:to-transparent" />
                    <div className="md:hidden absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/55 to-transparent pointer-events-none" />
                    <div className="hidden md:block absolute inset-x-0 bottom-0 p-7 text-white space-y-2.5">
                      <span className="inline-block px-3 py-1 rounded-full bg-[#2C6289] text-white text-[10.5px] font-bold uppercase tracking-wider">
                        {agencyName}
                      </span>
                      <h2 className="font-display font-extrabold text-[25px] leading-[1.2] text-white">
                        Vivez l&apos;aventure authentique au Maroc
                      </h2>
                      <p className="text-[13.5px] text-slate-100/90 leading-relaxed">
                        Nos prochains départs organisés sont en préparation. Contactez-nous pour un itinéraire sur-mesure.
                      </p>
                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-4 text-[13.5px]">
                        <span className="font-semibold text-white">Départs sur-mesure</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-white group-hover:translate-x-0.5 transition-transform">
                          <span>Demander un devis</span>
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {mobileResultsVisible && (
            <section
              ref={filteredResultsRef}
              id="home-filtered-results"
              aria-live="polite"
              className="md:hidden bg-[#F8FAFC] border-y border-slate-200/80 px-4 py-5 space-y-4 scroll-mt-16"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2C6289]">
                    Résultats de recherche
                  </p>
                  <h2 className="font-display font-bold text-lg text-slate-900 leading-snug tabular-nums">
                    {mobileFilteredTrips.length}{' '}
                    {mobileFilteredTrips.length > 1 ? 'voyages trouvés' : 'voyage trouvé'}
                  </h2>
                </div>
                {hasActiveMobileFilters && (
                  <button
                    type="button"
                    onClick={resetMobileFilters}
                    className="shrink-0 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-700 active:bg-slate-100"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>

              {mobileFilteredTrips.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {mobileFilteredTrips.map((trip) => (
                    <StandardTripCard
                      key={trip.id}
                      trip={trip}
                      onOpenTrip={onOpenTrip}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2.5">
                  <p className="text-sm font-semibold text-slate-800">
                    Aucun voyage trouvé pour ces critères.
                  </p>
                  <button
                    type="button"
                    onClick={resetMobileFilters}
                    className="px-4 py-2 rounded-full bg-[#EDF3F7] text-[#2C6289] text-xs font-semibold active:bg-[#dce8f0]"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              )}

              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigateWithMobileFilters()}
                  className="text-xs font-semibold text-[#2C6289] inline-flex items-center gap-1 hover:underline"
                >
                  <span>Ouvrir le catalogue complet</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          )}
          </div>
        );
      }

      case 'featured':
        return (
          <HorizontalSectionRow
            key="featured"
            variant="featured"
            kicker={homepageSettings.featured_kicker}
            kickerClassName="text-[#B45309]"
            title={homepageSettings.featured_title}
            subtitle={homepageSettings.featured_subtitle}
            ctaLabel={FR_LOCALE.labels.seeAllTrips}
            onCtaClick={() => onNavigate('/sejours?featured=1')}
            bgClassName="bg-[#FAF5EB] py-4 sm:py-6 lg:py-7 border-y border-[#E9E0CE]"
          >
            {featuredTrips.length > 0 ? (
              featuredTrips.map((trip) => (
                <div
                  key={trip.id}
                  className={`w-[calc((100%-12px)/1.5)] sm:w-[40%] md:w-[31%] shrink-0 snap-start ${
                    featuredTrips.length > 5
                      ? 'lg:w-[calc((100%-72px)/5.18)]'
                      : 'lg:w-[calc((100%-72px)/5)]'
                  }`}
                >
                  <FeaturedTripCompactCard trip={trip} onOpenTrip={onOpenTrip} />
                </div>
              ))
            ) : (
              <div className="w-full rounded-2xl border border-amber-200/70 bg-white p-8 text-center space-y-3">
                <Compass className="w-8 h-8 text-amber-600/80 mx-auto" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Nouvelle sélection à venir
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Nos séjours à la une sont en cours de mise à jour. Découvrez notre catalogue ou demandez un voyage sur-mesure.
                </p>
              </div>
            )}
          </HorizontalSectionRow>
        );

      case 'weekly':
        return (
          <HorizontalSectionRow
            key="weekly"
            title={homepageSettings.weekly_title}
            subtitle={homepageSettings.weekly_subtitle}
            ctaLabel={FR_LOCALE.labels.seeAllTrips}
            onCtaClick={() => onNavigate('/sejours?weekly=1')}
            bgClassName="bg-white py-6 sm:py-10 lg:py-11"
          >
            {weeklyTrips.length > 0 ? (
              weeklyTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start"
                >
                  <StandardTripCard trip={trip} onOpenTrip={onOpenTrip} />
                </div>
              ))
            ) : (
              <div className="w-full lg:flex-1 min-w-[280px] rounded-2xl border border-slate-200/80 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center space-y-2.5">
                <Compass className="w-8 h-8 text-[#2C6289]/70" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Prochains départs en préparation
                </h3>
                <p className="text-sm text-slate-500 max-w-md">
                  Aucun départ hebdomadaire n&apos;est publié pour le moment. Revenez bientôt ou contactez notre équipe.
                </p>
              </div>
            )}
            <div className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start">
              <DiscoveryBannerCard
                imageUrl={weeklyTrips[0]?.primary_image_card || DEMO_HERO_FALLBACK_IMAGE}
                onExplore={() => onNavigate('/sejours')}
              />
            </div>
          </HorizontalSectionRow>
        );

      case 'category_showcase':
        return (
          <HorizontalSectionRow
            key="category_showcase"
            title={showcaseCategory ? showcaseCategory.title : 'Désert, Sahara & Grand Sud'}
            subtitle={showcaseCategory?.description || 'Merzouga, Ouarzazate, Dakhla et nuits étoilées.'}
            ctaLabel={FR_LOCALE.labels.exploreAllTrips}
            onCtaClick={() =>
              onNavigate(
                showcaseCategory ? `/sejours?category=${showcaseCategory.slug}` : '/sejours'
              )
            }
            bgClassName="bg-[#F7F9FC] py-6 sm:py-10 lg:py-11 border-y border-slate-100"
          >
            {displayShowcaseTrips.length > 0 ? (
              displayShowcaseTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start"
                >
                  <StandardTripCard trip={trip} onOpenTrip={onOpenTrip} />
                </div>
              ))
            ) : (
              <div className="w-full lg:flex-1 min-w-[280px] rounded-2xl border border-slate-200/80 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center space-y-2.5">
                <Compass className="w-8 h-8 text-[#2C6289]/70" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Itinéraires en cours de publication
                </h3>
                <p className="text-sm text-slate-500 max-w-md">
                  Nos séjours pour cette destination seront affichés ici dès leur publication depuis le tableau de bord.
                </p>
              </div>
            )}
            <div className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start">
              <DiscoveryBannerCard
                imageUrl={showcaseCategory?.image_url || DEMO_HERO_FALLBACK_IMAGE}
                onExplore={() => onNavigate('/sejours')}
              />
            </div>
          </HorizontalSectionRow>
        );

      case 'special_offers':
        return (
          <HorizontalSectionRow
            key="special_offers"
            title={homepageSettings.special_offers_title}
            subtitle={homepageSettings.special_offers_subtitle}
            ctaLabel={FR_LOCALE.labels.seeAllOffers}
            onCtaClick={() => onNavigate('/sejours?special=1')}
            bgClassName="bg-white py-6 sm:py-10 lg:py-11"
          >
            {specialOfferTrips.length > 0 ? (
              specialOfferTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start"
                >
                  <StandardTripCard trip={trip} onOpenTrip={onOpenTrip} />
                </div>
              ))
            ) : (
              <div className="w-full lg:flex-1 min-w-[280px] rounded-2xl border border-slate-200/80 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center space-y-2.5">
                <Sparkles className="w-8 h-8 text-amber-500/80" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Aucune offre spéciale active actuellement
                </h3>
                <p className="text-sm text-slate-500 max-w-md">
                  Consultez nos offres régulières ou contactez notre équipe pour bénéficier d&apos;un tarif groupe.
                </p>
              </div>
            )}
            <div className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start">
              <DiscoveryBannerCard
                imageUrl={specialOfferTrips[0]?.primary_image_card || DEMO_HERO_FALLBACK_IMAGE}
                onExplore={() => onNavigate('/sejours')}
              />
            </div>
          </HorizontalSectionRow>
        );

      case 'catalog_banner':
        return (
          <section
            key="catalog_banner"
            className="bg-[#F8FAFC] py-4 lg:py-14 lg:border-t lg:border-t-[#E9EEF4] lg:border-b lg:border-b-[#E7EDF3]"
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
              <div className="rounded-2xl bg-[#F3F8FB] border border-[#D5E4EF] p-6 sm:p-7 lg:px-7 lg:py-[26px] flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white border border-[#E0EAF2] shadow-xs flex items-center justify-center text-[#2D73A5] shrink-0">
                    <Compass className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#2D73A5]">
                      Nos séjours organisés
                    </p>
                    <h2 className="font-display font-bold text-lg sm:text-xl lg:text-[21px] text-[#0F172B]">
                      Explorez l&apos;ensemble de nos séjours organisés ({totalPublishedTrips} disponible
                      {totalPublishedTrips > 1 ? 's' : ''})
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/sejours')}
                  className="px-5 lg:px-6 py-3 lg:py-3.5 rounded-xl bg-[#2D73A5] hover:bg-[#25608B] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Voir et filtrer tous les séjours</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        );

      case 'recently_viewed':
        if (recentTrips.length === 0) return null;
        return (
          <section
            key="recently_viewed"
            className="bg-white py-10 lg:py-11 lg:border-b lg:border-slate-100"
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <History className="w-5 h-5 text-[#2C6289] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="font-display font-bold text-lg text-slate-900">
                      {FR_LOCALE.labels.recentlyViewed}
                    </h2>
                    <p className="text-xs text-slate-500">{FR_LOCALE.labels.recentlyViewedSub}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clearRecentlyViewedTrips();
                    setRecentTrips([]);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{FR_LOCALE.labels.clear}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
                {recentTrips.map((trip) => (
                  <div
                    key={trip.id}
                    onClick={() => onOpenTrip(trip.slug)}
                    className="cursor-pointer p-3 rounded-xl border border-slate-200/80 bg-white hover:border-[#2C6289] transition-colors flex items-center gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <SafeImage
                      src={trip.primary_image_thumb || trip.primary_image_card}
                      alt={trip.title}
                      className="w-20 aspect-video lg:w-[88px] rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display font-semibold text-xs lg:text-[13px] leading-snug max-md:leading-[1.32] max-md:tracking-[-0.01em] max-md:break-normal max-md:[hyphens:none] max-md:[overflow-wrap:normal] max-md:[text-wrap:balance] text-slate-900">
                        {isMobile ? formatFrenchTripTitle(trip.title) : trip.title}
                      </h3>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] lg:text-[11.5px]">
                        <span className="text-slate-400 truncate inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{trip.duration_label}</span>
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums shrink-0">
                          {formatMad(trip.base_price)} MAD
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'private_trips':
        return (
          <section
            key="private_trips"
            className="bg-white py-6 sm:py-10 lg:py-14 lg:border-b lg:border-slate-100"
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
              <div className="rounded-[20px] bg-[#F5F9FB] border border-[#E3EDF2] px-5 py-7 sm:p-9 lg:px-10 lg:py-10 flex flex-col items-center text-center lg:flex-row lg:items-center lg:text-left justify-between gap-5 lg:gap-6">
                <div className="flex flex-col items-center lg:items-start space-y-3 lg:space-y-3.5 max-w-md lg:max-w-[600px]">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/80 text-[10px] min-[370px]:text-[10.5px] sm:text-[11px] font-bold tracking-[0.04em] uppercase text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] max-w-full">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="leading-none">{homepageSettings.private_badge}</span>
                  </span>
                  <h2 className="font-display font-extrabold text-[21px] sm:text-[27px] lg:text-[31px] leading-[1.24] lg:leading-[1.2] tracking-[-0.015em] lg:tracking-[-0.02em] text-[#0B172A] [text-wrap:balance]">
                    {homepageSettings.private_title}
                  </h2>
                  <p className="text-[13px] sm:text-[14.5px] text-slate-500 lg:text-slate-600 leading-[1.55] lg:leading-[1.6] max-w-[330px] sm:max-w-lg lg:max-w-none">
                    {homepageSettings.private_description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPrivateModalOpen(true)}
                  className="self-center lg:self-auto px-6 lg:px-7 py-3 lg:py-3.5 rounded-[14px] lg:rounded-xl bg-[#0E955E] hover:bg-[#0B8050] text-white text-[13.5px] lg:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(14,149,94,0.22)] transition-colors whitespace-nowrap shrink-0 max-w-full"
                >
                  <MessageCircle className="w-4 h-4 fill-white text-white shrink-0" />
                  <span>{homepageSettings.private_cta_label}</span>
                </button>
              </div>
            </div>
          </section>
        );

      case 'why_us':
        return (
          <section
            key="why_us"
            className="bg-white py-8 sm:py-12 lg:py-14 lg:border-b lg:border-slate-100"
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8 lg:space-y-10">
              <div className="text-center max-w-2xl mx-auto space-y-2 sm:space-y-2.5">
                <p className="text-[10.5px] sm:text-[11px] font-bold tracking-[0.06em] uppercase text-[#2C6289]">
                  {homepageSettings.why_kicker}
                </p>
                <h2 className="font-display font-extrabold text-[22px] sm:text-3xl lg:text-[34px] leading-[1.2] lg:leading-[1.18] tracking-[-0.02em] text-[#0B172A] [text-wrap:balance]">
                  {homepageSettings.why_title}
                </h2>
                <p className="text-[12.5px] sm:text-sm lg:text-[14.5px] text-slate-500 leading-[1.55] sm:leading-relaxed max-w-[340px] sm:max-w-[560px] mx-auto">
                  {homepageSettings.why_subtitle}
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                {safeWhyItems.map((item, idx) => {
                  const iconStyle =
                    item.color === 'emerald'
                      ? 'bg-[#E7F6F0] text-[#109E61]'
                      : item.color === 'violet'
                        ? 'bg-[#F0ECFC] text-[#6D4AFF]'
                        : item.color === 'teal'
                          ? 'bg-[#E6F6F5] text-[#0D9488]'
                          : 'bg-[#EAF2FB] text-[#2C6289]';
                  const IconComp =
                    item.color === 'emerald'
                      ? Users
                      : item.color === 'violet'
                        ? ShieldCheck
                        : item.color === 'teal'
                          ? Phone
                          : Bus;

                  return (
                    <div
                      key={idx}
                      className="min-w-0 p-3 sm:p-5 lg:p-6 rounded-[18px] sm:rounded-2xl border border-slate-200/80 bg-white space-y-3 sm:space-y-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)] flex flex-col lg:min-h-[196px]"
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${iconStyle}`}
                      >
                        <IconComp className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                      </div>
                      <div className="min-w-0 space-y-1.5 sm:space-y-2">
                        <h3 className="font-display font-bold text-[12px] min-[360px]:text-[13.5px] sm:text-[15px] leading-[1.28] text-[#0B172A] break-words">
                          {item.title}
                        </h3>
                        <p className="text-[11px] min-[360px]:text-[11.5px] sm:text-[13px] text-slate-500 leading-[1.45] sm:leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'team': {
        if (team.length === 0) return null;
        const desktopGridClass =
          team.length <= 2
            ? 'lg:grid-cols-2 lg:max-w-[680px]'
            : team.length === 3
              ? 'lg:grid-cols-3 lg:max-w-[960px]'
              : team.length === 4
                ? 'lg:grid-cols-4 lg:max-w-[1180px]'
                : 'lg:grid-cols-5 lg:max-w-[1360px]';
        return (
          <section key="team" className="bg-white py-10 sm:py-16 lg:py-20 border-b border-slate-100">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-10 lg:space-y-12">
              <div className="text-center max-w-[330px] sm:max-w-[560px] mx-auto space-y-1.5 sm:space-y-2.5">
                <p className="text-[10.5px] sm:text-[11px] lg:text-[11.5px] font-bold tracking-[0.12em] uppercase text-[#2D73A5]">
                  {homepageSettings.team_kicker}
                </p>
                <h2 className="font-display font-extrabold text-[26px] sm:text-[34px] lg:text-[42px] leading-[1.15] tracking-[-0.02em] text-[#0B172A]">
                  {homepageSettings.team_title}
                </h2>
                <p className="text-[13px] sm:text-[15px] text-slate-500 leading-[1.5] sm:leading-relaxed pt-0.5 max-w-[520px] mx-auto">
                  {homepageSettings.team_subtitle}
                </p>
              </div>

              <div
                className={`max-w-[780px] mx-auto space-y-3 sm:space-y-4 lg:space-y-0 lg:grid lg:gap-5 xl:gap-6 lg:items-stretch ${desktopGridClass}`}
              >
                {team.map((member, idx) => {
                  const igHref = getSafeExternalInstagramUrl(member.instagram_url);
                  return (
                    <div
                      key={member.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedTeamMember(member)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedTeamMember(member);
                        }
                      }}
                      className="group cursor-pointer px-4 py-3.5 sm:px-6 sm:py-5 lg:relative lg:px-5 xl:px-6 lg:pt-8 lg:pb-8 rounded-[18px] sm:rounded-2xl lg:rounded-[18px] border border-slate-200/85 lg:border-slate-200/75 bg-white shadow-[0_3px_14px_-8px_rgba(15,23,42,0.12)] lg:shadow-[0_2px_10px_-6px_rgba(15,23,42,0.06)] hover:border-[#2D73A5]/40 hover:shadow-[0_6px_22px_-8px_rgba(15,23,42,0.12)] lg:hover:shadow-[0_10px_28px_-12px_rgba(15,23,42,0.12)] lg:hover:-translate-y-0.5 transition-all flex items-center lg:flex-col lg:items-center lg:justify-start gap-3.5 sm:gap-5 lg:gap-0 text-left lg:text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D73A5]/40"
                    >
                      <TeamMemberAvatar
                        member={member}
                        sizeClass="w-[62px] h-[62px] sm:w-[72px] sm:h-[72px] lg:w-[116px] lg:h-[116px] xl:w-[126px] xl:h-[126px]"
                        textClass="text-base sm:text-xl lg:text-3xl"
                        className="ring-1 ring-slate-200/60 shadow-[0_2px_8px_-4px_rgba(15,23,42,0.12)] lg:ring-0 lg:shadow-[0_2px_10px_-4px_rgba(15,23,42,0.08)]"
                        colorSeed={idx}
                      />

                      <div className="min-w-0 flex-1 lg:flex-none lg:w-full lg:mt-6">
                        <h3 className="font-display font-bold text-[15px] sm:text-[16px] lg:text-[18px] xl:text-[19px] lg:font-extrabold leading-[1.3] lg:leading-[1.28] lg:tracking-[-0.01em] text-[#0B172A] max-lg:truncate">
                          {member.name}
                        </h3>
                        <p className="text-[12.5px] sm:text-[13px] lg:text-[12.5px] xl:text-[13px] font-semibold text-[#2D73A5] leading-[1.3] lg:leading-[1.35] mt-0.5 lg:mt-1.5 max-lg:truncate">
                          {member.role}
                        </p>
                        {member.bio && (
                          <p className="text-[12px] sm:text-[13px] lg:text-[12.5px] xl:text-[13px] text-slate-500 max-lg:line-clamp-2 leading-[1.45] sm:leading-[1.55] lg:leading-[1.68] mt-1.5 lg:mt-3.5 break-words">
                            {member.bio}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-center justify-between self-stretch py-0.5 gap-2.5 sm:gap-3 shrink-0 lg:absolute lg:top-3.5 lg:right-3.5 lg:self-auto lg:py-0 lg:gap-0">
                        {igHref ? (
                          <a
                            href={igHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="w-8 h-8 rounded-full border border-pink-200/95 lg:border-slate-200/70 bg-white lg:shadow-[0_1px_4px_rgba(15,23,42,0.04)] hover:bg-pink-50 hover:border-pink-300 lg:hover:border-pink-200 text-pink-500 hover:text-pink-600 flex items-center justify-center transition-colors"
                            aria-label={`Ouvrir le profil Instagram de ${member.name}`}
                          >
                            <Instagram className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span
                            onClick={(e) => e.stopPropagation()}
                            className="w-8 h-8 rounded-full border border-pink-200/80 lg:border-slate-200/70 bg-white lg:shadow-[0_1px_4px_rgba(15,23,42,0.04)] text-pink-400 flex items-center justify-center cursor-default"
                            title="Lien Instagram non renseigné"
                            aria-hidden="true"
                          >
                            <Instagram className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#2D73A5] group-hover:translate-x-0.5 transition-all lg:hidden" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      }

      case 'pillars':
        return (
          <section key="pillars" className="hidden md:block bg-white py-14 lg:py-11">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-10 lg:space-y-7">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 text-center">
                {homepageSettings.pillars_title}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {safePillars.map((pillar, idx) => {
                  const style =
                    pillar.color === 'violet'
                      ? { box: 'bg-violet-50 text-violet-600', dot: 'bg-violet-400', Icon: ShieldCheck }
                      : pillar.color === 'rose'
                        ? { box: 'bg-rose-50 text-rose-500', dot: 'bg-rose-400', Icon: Heart }
                        : pillar.color === 'emerald'
                          ? { box: 'bg-emerald-50 text-[#109E61]', dot: 'bg-emerald-500', Icon: Leaf }
                          : { box: 'bg-[#EDF3F7] text-[#2C6289]', dot: 'bg-[#2C6289]', Icon: Compass };
                  const IconComp = style.Icon;

                  return (
                    <div
                      key={idx}
                      className="p-6 rounded-2xl border border-slate-200/80 bg-white space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${style.box}`}>
                          <IconComp className="w-5 h-5" />
                        </div>
                        <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                      </div>
                      <div className="space-y-2">
                        <h3 className="font-display font-bold text-[15px] text-slate-900">
                          {pillar.title}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed">
                          {pillar.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section
            key="testimonials"
            className="bg-[#F8FAFC] py-14 sm:py-16 lg:py-[72px] border-y border-slate-100"
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-9 sm:space-y-10">
              {/* En-tête : Titre à gauche + Note globale & Flèches à droite */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2.5 max-w-xl">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFF6FB] border border-[#D4E3EF] text-[#2D73A5] text-[11px] font-bold tracking-[0.06em] uppercase">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{homepageSettings.testimonials_badge}</span>
                  </span>
                  <h2 className="font-display font-extrabold text-[28px] sm:text-[34px] lg:text-[36px] leading-[1.15] tracking-[-0.02em] text-[#0F172B]">
                    {homepageSettings.testimonials_title}
                  </h2>
                  <p className="text-[14px] sm:text-[14.5px] text-slate-500">
                    {homepageSettings.testimonials_subtitle}
                  </p>
                </div>

                {/* Bloc notation globale + flèches de navigation */}
                <div className="flex items-center justify-between md:justify-start gap-2 sm:gap-3 w-full md:w-auto md:shrink-0 md:self-auto">
                  <div className="flex flex-col min-[430px]:flex-row min-[430px]:items-center gap-1 min-[430px]:gap-3.5 px-3 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-white border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] flex-1 min-w-0 md:flex-initial">
                    <div className="flex items-center gap-2 min-[430px]:contents">
                      <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-[15px] h-[15px] sm:w-[17px] sm:h-[17px] fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <span className="min-[430px]:hidden font-display font-extrabold text-[14px] text-[#0F172B] tabular-nums leading-tight shrink-0">
                        {averageRating} / 5
                      </span>
                    </div>
                    <div className="text-left min-w-0">
                      <span className="hidden min-[430px]:block font-display font-extrabold text-[15px] text-[#0F172B] tabular-nums leading-tight">
                        {averageRating} / 5
                      </span>
                      <p className="text-[11px] sm:text-[11.5px] text-slate-500 leading-tight min-[430px]:mt-0.5 md:whitespace-nowrap">
                        Avis vérifiés de nos voyageurs
                      </p>
                    </div>
                  </div>

                  {testimonials.length > 1 && (
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => scrollToTestimonial(activeTestimonialIdx - 1)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 shadow-[0_1px_4px_rgba(15,23,42,0.04)] flex items-center justify-center text-slate-600 transition-colors"
                        aria-label="Avis précédent"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToTestimonial(activeTestimonialIdx + 1)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 shadow-[0_1px_4px_rgba(15,23,42,0.04)] flex items-center justify-center text-slate-600 transition-colors"
                        aria-label="Avis suivant"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Cartes d'avis disposées horizontalement */}
              {testimonials.length > 0 ? (
                <div
                  ref={testimonialsTrackRef}
                  onScroll={() => {
                    const track = testimonialsTrackRef.current;
                    if (!track || testimonials.length === 0) return;
                    const scrollLeft = track.scrollLeft;
                    let closestIdx = 0;
                    let minDist = Infinity;
                    for (let i = 0; i < track.children.length; i++) {
                      const el = track.children[i] as HTMLElement;
                      const dist = Math.abs(el.offsetLeft - scrollLeft);
                      if (dist < minDist) {
                        minDist = dist;
                        closestIdx = i;
                      }
                    }
                    if (closestIdx !== activeTestimonialIdx) {
                      setActiveTestimonialIdx(closestIdx);
                    }
                  }}
                  className="relative flex gap-5 lg:gap-6 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pb-1 -mx-4 px-4 scroll-pl-4 sm:mx-0 sm:px-0 sm:scroll-pl-0"
                >
                  {testimonials.map((item, idx) => {
                    return (
                      <article
                        key={item.id}
                        className="w-[88%] sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-48px)/3.18)] shrink-0 snap-start bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] p-6 sm:p-7 flex flex-col justify-between min-h-[258px]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((starNum) => (
                                <Star
                                  key={starNum}
                                  className={`w-4 h-4 ${
                                    starNum <= item.rating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'fill-slate-100 text-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-2 text-[12px] text-slate-400 shrink-0">
                              <span className="tabular-nums">{item.published_date}</span>
                              <Quote className="w-6 h-6 text-[#D8E2EA]" />
                            </div>
                          </div>

                          <p
                            dir="auto"
                            className="mt-5 mb-6 text-[14.5px] text-slate-600 leading-[1.68] line-clamp-4"
                          >
                            « {item.comment} »
                          </p>
                        </div>

                        <div className="pt-4 flex items-center gap-3.5 mt-auto">
                          <TestimonialAvatar
                            name={item.author_name}
                            photoUrl={item.photo_url}
                            colorSeed={idx}
                            sizeClass="w-11 h-11"
                            textClass="text-[13px]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-display font-bold text-[14.5px] text-[#0F172B] truncate">
                                {item.author_name}
                              </span>
                              {item.is_verified && (
                                <BadgeCheck
                                  className="w-4 h-4 text-[#2D73A5] shrink-0"
                                  aria-label="Avis vérifié"
                                />
                              )}
                            </div>
                            <p className="text-[12px] truncate mt-0.5">
                              {item.author_city && (
                                <span className="text-slate-400">{item.author_city}</span>
                              )}
                              {item.author_city && item.trip_title && (
                                <span className="text-slate-300 mx-1.5">•</span>
                              )}
                              {item.trip_title && (
                                <span className="text-[#2D73A5] font-medium">{item.trip_title}</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-8 text-center space-y-2">
                  <MessageCircle className="w-8 h-8 text-[#2D73A5]/60 mx-auto" />
                  <h3 className="font-display font-bold text-base text-slate-900">
                    Soyez le premier à partager votre expérience
                  </h3>
                  <p className="text-sm text-slate-500">
                    Vous avez voyagé avec {agencyName} ? Partagez votre retour avec notre communauté.
                  </p>
                </div>
              )}

              {/* Indicateurs de pagination + Bouton laisser un avis */}
              <div className="flex flex-col items-center gap-5 pt-1">
                {testimonials.length > 1 && (
                  <div className="flex items-center gap-2">
                    {testimonials.map((t, idx) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => scrollToTestimonial(idx)}
                        aria-label={`Afficher l'avis ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeTestimonialIdx
                            ? 'w-7 bg-[#2D73A5]'
                            : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="px-6 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-[13px] font-semibold text-slate-700 inline-flex items-center gap-2 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors"
                >
                  <PenLine className="w-4 h-4 text-[#2D73A5]" />
                  <span>{FR_LOCALE.labels.leaveReview}</span>
                </button>
              </div>
            </div>
          </section>
        );

      case 'instagram': {
        if (instagram.length === 0) return null;
        const igHandle = siteSettings.instagram_handle || '@smart_orga';
        const igHref = siteSettings.instagram_url ? sanitizeHref(siteSettings.instagram_url) : '';
        return (
          <section key="instagram" className="bg-white py-10 sm:py-14 lg:py-12">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-6 sm:space-y-8 lg:space-y-6 text-center">
              <div className="space-y-2 max-w-xl mx-auto">
                <p className="inline-flex items-center justify-center gap-1.5 text-[10.5px] sm:text-[11px] font-bold tracking-[0.06em] uppercase text-[#2C6289]">
                  <Instagram className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                  <span>{igHandle} • INSTAGRAM GALLERY</span>
                  <ExternalLink className="w-3 h-3 text-[#6B93B2] shrink-0" />
                </p>
                <h2 className="font-display font-extrabold text-[27px] sm:text-4xl leading-[1.15] tracking-[-0.02em] text-[#0B172A] max-w-[300px] sm:max-w-none mx-auto">
                  {homepageSettings.instagram_title}
                </h2>
                <p className="text-[13px] sm:text-sm text-slate-500 leading-[1.55] max-w-[320px] sm:max-w-none mx-auto">
                  {homepageSettings.instagram_subtitle}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                {instagram.slice(0, 6).map((post) => {
                  const postHref = getSafeInstagramPostUrl(post.post_url);
                  if (!postHref) {
                    return (
                      <div
                        key={post.id}
                        className="relative aspect-square rounded-[14px] sm:rounded-2xl overflow-hidden bg-slate-100"
                      >
                        <SafeImage
                          src={post.image_url}
                          alt={post.caption || 'Photo voyage SMART ORGA'}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center">
                          <Instagram className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    );
                  }
                  return (
                    <a
                      key={post.id}
                      href={postHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={
                        post.caption
                          ? `Voir la publication Instagram : ${post.caption}`
                          : 'Voir la publication sur Instagram'
                      }
                      className="group relative aspect-square rounded-[14px] sm:rounded-2xl overflow-hidden bg-slate-100 cursor-pointer ring-0 hover:ring-2 hover:ring-pink-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 transition-all duration-200"
                    >
                      <SafeImage
                        src={post.image_url}
                        alt={post.caption || 'Photo voyage SMART ORGA'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/28 transition-colors duration-200 flex items-center justify-center pointer-events-none">
                        <span className="opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-100 transition-all duration-200 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-xs text-white text-[11px] font-semibold">
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span>Instagram</span>
                        </span>
                      </div>
                      <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center">
                        <Instagram className="w-3.5 h-3.5" />
                      </div>
                    </a>
                  );
                })}
              </div>

              <div className="pt-1 sm:pt-0">
                {igHref ? (
                  <a
                    href={igHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full max-w-[340px] sm:max-w-none sm:w-auto items-center justify-center gap-2 px-4 min-[360px]:px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] text-white text-[11.5px] min-[360px]:text-[13px] sm:text-sm font-semibold shadow-[0_8px_20px_-8px_rgba(225,48,108,0.45)] hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <Instagram className="w-4 h-4 shrink-0" />
                    <span>Suivez-nous sur Instagram {igHandle}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/contact')}
                    className="inline-flex w-full max-w-[340px] sm:max-w-none sm:w-auto items-center justify-center gap-2 px-4 min-[360px]:px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] text-white text-[11.5px] min-[360px]:text-[13px] sm:text-sm font-semibold shadow-[0_8px_20px_-8px_rgba(225,48,108,0.45)] hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <Instagram className="w-4 h-4 shrink-0" />
                    <span>Suivez-nous sur Instagram {igHandle}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      }

      case 'faq':
        return (
          <section key="faq" className="bg-[#F7F9FC] py-16 lg:py-12 border-t border-slate-100">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-10 lg:space-y-7">
              <div className="text-center max-w-xl mx-auto space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#2C6289]">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{homepageSettings.faq_kicker}</span>
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-slate-900">
                  {homepageSettings.faq_title}
                </h2>
                <p className="text-sm text-slate-500">{homepageSettings.faq_subtitle}</p>
              </div>

              <div className="max-w-3xl mx-auto space-y-3">
                {faqs.length > 0 ? (
                  faqs.map((faq, idx) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div
                        key={faq.id}
                        className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full px-5 py-4 text-left flex items-center justify-between gap-4"
                          aria-expanded={isOpen}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[#EDF3F7] text-[#2C6289] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <span className="font-display font-bold text-sm sm:text-[15px] text-slate-900">
                              {faq.question}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-5 pb-5 pl-[54px] text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center space-y-2">
                    <HelpCircle className="w-7 h-7 text-[#2C6289]/60 mx-auto" />
                    <p className="text-sm font-semibold text-slate-800">
                      Aucune question publiée pour le moment
                    </p>
                    <p className="text-xs text-slate-500">
                      Notre équipe reste disponible pour répondre directement à toutes vos demandes.
                    </p>
                  </div>
                )}

                {/* Bandeau question spécifique */}
                <div className="mt-6 p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900">
                      Vous avez une autre question spécifique ?
                    </h3>
                    <p className="text-xs text-slate-500">
                      Nos conseillers sont disponibles pour vous aiguiller selon vos envies.
                    </p>
                  </div>

                  {whatsappFaqUrl ? (
                    <a
                      href={whatsappFaqUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Discuter avec nous</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('/contact')}
                      className="px-4 py-2.5 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Discuter avec nous</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <main>
      {/* 1. Section Hero (toujours en tête) */}
      {renderSection('hero')}

      {/* 2. Section permanente dorée « Voyages à la une » (toujours en 1re position voyages) */}
      {renderSection('featured')}

      {/* 3. Sections personnalisées dynamiques actives & non vides */}
      {activeCustomSections.map((sec, idx) => (
        <HorizontalSectionRow
          key={`custom-section-${sec.id}`}
          title={sec.title}
          subtitle={sec.description || undefined}
          ctaLabel={FR_LOCALE.labels.seeAllTrips}
          onCtaClick={() => onNavigate('/sejours')}
          bgClassName={
            idx % 2 === 0
              ? 'bg-white py-6 sm:py-10 lg:py-11'
              : 'bg-[#F7F9FC] py-6 sm:py-10 lg:py-11 border-y border-slate-100'
          }
        >
          {sec.resolvedTrips.map((trip) => (
            <div
              key={trip.id}
              className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start"
            >
              <StandardTripCard trip={trip} onOpenTrip={onOpenTrip} />
            </div>
          ))}
          <div className="w-[82%] sm:w-[46%] lg:w-[calc((100%-80px)/4.22)] shrink-0 snap-start">
            <DiscoveryBannerCard
              imageUrl={sec.resolvedTrips[0]?.primary_image_card || DEMO_HERO_FALLBACK_IMAGE}
              onExplore={() => onNavigate('/sejours')}
            />
          </div>
        </HorizontalSectionRow>
      ))}

      {/* 4. Blocs éditoriaux restants (avec repli automatique si migration 004 non encore appliquée) */}
      {orderedSections
        .filter((s) => {
          if (!s.is_visible) return false;
          if (s.section_key === 'hero' || s.section_key === 'featured') return false;
          if (
            customSectionsTableReady &&
            ['weekly', 'category_showcase', 'special_offers'].includes(s.section_key)
          ) {
            return false;
          }
          return true;
        })
        .map((s) => renderSection(s.section_key))}

      <PrivateTripModal
        isOpen={privateModalOpen}
        onClose={() => setPrivateModalOpen(false)}
        siteSettings={siteSettings}
      />
      <ReviewModal isOpen={reviewModalOpen} onClose={() => setReviewModalOpen(false)} />
      <TeamMemberModal
        member={selectedTeamMember}
        onClose={() => setSelectedTeamMember(null)}
      />
    </main>
  );
}
