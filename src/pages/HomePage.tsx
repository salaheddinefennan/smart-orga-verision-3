import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Heart,
  HelpCircle,
  History,
  Instagram,
  Leaf,
  MessageCircle,
  PenLine,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { HorizontalSectionRow } from '../components/HorizontalSectionRow';
import { ReviewModal } from '../components/ReviewModal';
import { SafeImage } from '../components/SafeImage';
import {
  DiscoveryBannerCard,
  FeaturedTripCompactCard,
  StandardTripCard,
} from '../components/TripCards';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_HOMEPAGE_SETTINGS,
  DEMO_HERO_FALLBACK_IMAGE,
} from '../../shared/defaults';
import { FR_LOCALE } from '../i18n/fr';
import type { BootstrapData, TripSummary } from '../types/travel';
import {
  buildWhatsAppUrl,
  clearRecentlyViewedTrips,
  formatMad,
  getRecentlyViewedTrips,
  sanitizeHref,
} from '../utils/format';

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
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<number | null>(faqs[0]?.id ?? null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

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

  const currentTestimonial = testimonials[activeTestimonialIdx] ?? testimonials[0];

  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const whatsappFaqUrl = buildWhatsAppUrl(
    siteSettings.whatsapp || siteSettings.phone,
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

  const renderSection = (sectionKey: string) => {
    switch (sectionKey) {
      case 'hero':
        return (
          <section
            key="hero"
            className="bg-gradient-to-b from-[#F8FAFD] via-white to-white pt-8 pb-14 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-16"
          >
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 xl:gap-10 items-center">
              {/* Colonne gauche */}
              <div className="lg:col-span-7 space-y-6 lg:space-y-6">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F1F6FA] border border-[#CFE0EE] text-[#26679A] text-[11px] sm:text-[11.5px] font-bold tracking-[0.06em] uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#26679A]" />
                  <span>{homepageSettings.hero_badge}</span>
                </div>

                <h1 className="font-display font-extrabold text-[clamp(2.2rem,4.35vw,3.8rem)] leading-[1.08] tracking-[-0.025em] text-[#0B172A] max-w-[650px]">
                  Voyagez en groupe{' '}
                  <br className="hidden lg:inline" />
                  <span className="text-[#2670A3]">et créez des souvenirs</span>{' '}
                  <br className="hidden lg:inline" />
                  avec Smart Orga
                </h1>

                <p className="text-[15.5px] sm:text-[16px] text-slate-600 leading-[1.68] max-w-[530px]">
                  {homepageSettings.hero_description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('/sejours')}
                    className="px-6 py-3.5 rounded-xl bg-[#2670A3] hover:bg-[#1F5C87] text-white text-[14.5px] font-semibold inline-flex items-center gap-2.5 shadow-sm transition-colors whitespace-nowrap"
                  >
                    <span>{homepageSettings.hero_primary_cta_label}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('/sejours?popular=1')}
                    className="px-6 py-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[14.5px] font-semibold inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>{homepageSettings.hero_secondary_cta_label}</span>
                  </button>
                </div>

                {/* Chiffres clés */}
                <div className="border-t border-slate-100 pt-5 mt-1 grid grid-cols-3 gap-4 sm:gap-6 max-w-[560px]">
                  {safeStats.map((st, idx) => {
                    const iconStyles =
                      st.tone === 'emerald'
                        ? 'bg-[#ECFDF5] text-[#109E61]'
                        : st.tone === 'amber'
                          ? 'bg-[#FFFBEB] text-[#D97706]'
                          : 'bg-[#EFF6FB] text-[#2670A3]';
                    const IconComp =
                      st.tone === 'emerald' ? Award : st.tone === 'amber' ? Compass : Users;
                    return (
                      <div key={idx} className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconStyles}`}
                        >
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-extrabold text-[15px] sm:text-[17px] text-[#0B172A] tabular-nums leading-tight">
                            {st.value}
                          </div>
                          <div className="text-[11.5px] sm:text-[12px] text-slate-500 truncate mt-0.5">
                            {st.label}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Raccourcis catégories */}
                <div className="pt-1 space-y-2.5 max-w-[600px]">
                  <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-slate-400">
                    Explorer par univers :
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {categories.length > 0
                      ? categories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => onNavigate(`/sejours?category=${cat.slug}`)}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:border-[#2670A3] hover:text-[#2670A3] text-[12.5px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap"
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
                            className="px-3.5 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:border-[#2670A3] hover:text-[#2670A3] text-[12.5px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap"
                          >
                            {dest.label}
                          </button>
                        ))}
                  </div>
                </div>
              </div>

              {/* Colonne droite : Grande carte voyage mis en avant (toujours affichée) */}
              <div className="lg:col-span-5 flex lg:justify-end">
                {currentHeroSlide ? (
                  <div
                    onClick={() => onOpenTrip(currentHeroSlide.slug)}
                    className="group cursor-pointer relative w-full lg:max-w-[490px] rounded-[24px] overflow-hidden shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22)] aspect-[4/4.35] bg-slate-900"
                  >
                    <SafeImage
                      src={currentHeroSlide.primary_image_large || currentHeroSlide.primary_image_card}
                      alt={currentHeroSlide.title}
                      loading="eager"
                      fetchPriority="high"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-900/40 via-45% to-transparent" />

                    {/* Indicateurs carrousel en haut à droite */}
                    {heroSlides.length > 1 && (
                      <div
                        className="absolute top-4 right-4 z-10 flex items-center gap-1.5 bg-slate-900/45 backdrop-blur-xs px-2.5 py-1.5 rounded-full"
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

                    {/* Flèches gauche / droite du carrousel */}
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
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/30 hover:bg-white/50 backdrop-blur-xs text-white flex items-center justify-center transition-colors"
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
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/30 hover:bg-white/50 backdrop-blur-xs text-white flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    {/* Contenu bas */}
                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 text-white space-y-2.5">
                      {currentHeroSlide.category_title && (
                        <span className="inline-block px-3 py-1 rounded-full bg-[#2670A3] text-white text-[10.5px] font-bold uppercase tracking-wider">
                          {currentHeroSlide.category_title}
                        </span>
                      )}

                      <h2 className="font-display font-extrabold text-[22px] sm:text-[25px] leading-[1.2] text-white line-clamp-2">
                        {currentHeroSlide.title}
                      </h2>

                      <p className="text-[13px] sm:text-[13.5px] text-slate-100/90 line-clamp-2 leading-relaxed">
                        {currentHeroSlide.short_description}
                      </p>

                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-4 text-xs sm:text-[13.5px]">
                        <span className="font-semibold text-white tabular-nums">
                          {currentHeroSlide.duration_label} · {formatMad(currentHeroSlide.base_price)} MAD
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
                    onClick={() => onNavigate('/voyage-prive')}
                    className="group cursor-pointer relative w-full lg:max-w-[490px] rounded-[24px] overflow-hidden shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22)] aspect-[4/4.35] bg-slate-900"
                  >
                    <SafeImage
                      src={DEMO_HERO_FALLBACK_IMAGE}
                      alt={`${agencyName} — Découvrez le Maroc`}
                      loading="eager"
                      fetchPriority="high"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-900/40 via-45% to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 text-white space-y-2.5">
                      <span className="inline-block px-3 py-1 rounded-full bg-[#2670A3] text-white text-[10.5px] font-bold uppercase tracking-wider">
                        {agencyName}
                      </span>
                      <h2 className="font-display font-extrabold text-[22px] sm:text-[25px] leading-[1.2] text-white">
                        Vivez l&apos;aventure authentique au Maroc
                      </h2>
                      <p className="text-[13px] sm:text-[13.5px] text-slate-100/90 leading-relaxed">
                        Nos prochains départs organisés sont en préparation. Contactez-nous pour un itinéraire sur-mesure.
                      </p>
                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-4 text-xs sm:text-[13.5px]">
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
        );

      case 'featured':
        return (
          <HorizontalSectionRow
            key="featured"
            kicker={homepageSettings.featured_kicker}
            kickerClassName="text-amber-700"
            title={homepageSettings.featured_title}
            subtitle={homepageSettings.featured_subtitle}
            accentBar={false}
            ctaLabel={FR_LOCALE.labels.seeAllTrips}
            onCtaClick={() => onNavigate('/sejours?featured=1')}
            bgClassName="bg-[#FAF5EB] py-12 sm:py-14 lg:py-10 border-y border-amber-100/80"
          >
            {featuredTrips.length > 0 ? (
              featuredTrips.map((trip) => (
                <div
                  key={trip.id}
                  className={`w-[78%] sm:w-[46%] shrink-0 snap-start ${
                    featuredTrips.length > 5
                      ? 'lg:w-[calc((100%-80px)/5.18)]'
                      : 'lg:w-[calc((100%-80px)/5)]'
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
            bgClassName="bg-white py-12 sm:py-14 lg:py-11"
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
                <Compass className="w-8 h-8 text-[#2B70A8]/70" />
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
            bgClassName="bg-[#F7F9FC] py-12 sm:py-14 lg:py-11 border-y border-slate-100"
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
                <Compass className="w-8 h-8 text-[#2B70A8]/70" />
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
            bgClassName="bg-white py-12 sm:py-14 lg:py-11"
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
          <section key="catalog_banner" className="bg-white py-4">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
              <div className="rounded-2xl bg-[#F4F8FB] border border-sky-100 p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white border border-sky-100 shadow-xs flex items-center justify-center text-[#2B70A8] shrink-0">
                    <Compass className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold tracking-wider uppercase text-[#2B70A8]">
                      Nos séjours organisés
                    </p>
                    <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                      Explorez l&apos;ensemble de nos séjours organisés ({totalPublishedTrips} disponible
                      {totalPublishedTrips > 1 ? 's' : ''})
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/sejours')}
                  className="px-5 py-3 rounded-xl bg-[#2B70A8] hover:bg-[#215987] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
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
          <section key="recently_viewed" className="bg-white py-10">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <History className="w-5 h-5 text-[#2B70A8] mt-0.5 shrink-0" />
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {recentTrips.map((trip) => (
                  <div
                    key={trip.id}
                    onClick={() => onOpenTrip(trip.slug)}
                    className="cursor-pointer p-3 rounded-xl border border-slate-200/80 bg-white hover:border-[#2B70A8] transition-colors flex items-center gap-3"
                  >
                    <SafeImage
                      src={trip.primary_image_thumb || trip.primary_image_card}
                      alt={trip.title}
                      className="w-16 h-14 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display font-semibold text-xs text-slate-900 line-clamp-2">
                        {trip.title}
                      </h3>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-400 truncate">{trip.duration_label}</span>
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
          <section key="private_trips" className="bg-white py-12">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold tracking-wider uppercase text-slate-700">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>{homepageSettings.private_badge}</span>
                  </span>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl leading-snug text-slate-900 [text-wrap:balance]">
                    {homepageSettings.private_title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {homepageSettings.private_description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/voyage-prive')}
                  className="self-start lg:self-auto px-6 py-3.5 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{homepageSettings.private_cta_label}</span>
                </button>
              </div>
            </div>
          </section>
        );

      case 'why_us':
        return (
          <section key="why_us" className="bg-white py-14 sm:py-16 lg:py-11">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-10 lg:space-y-7">
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <p className="text-[11px] font-bold tracking-wider uppercase text-[#2B70A8]">
                  {homepageSettings.why_kicker}
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-slate-900 [text-wrap:balance]">
                  {homepageSettings.why_title}
                </h2>
                <p className="text-sm text-slate-500">{homepageSettings.why_subtitle}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {safeWhyItems.map((item, idx) => {
                  const iconStyle =
                    item.color === 'emerald'
                      ? 'bg-emerald-50 text-[#109E61]'
                      : item.color === 'violet'
                        ? 'bg-violet-50 text-violet-600'
                        : item.color === 'teal'
                          ? 'bg-teal-50 text-teal-600'
                          : 'bg-[#EAF3FA] text-[#2B70A8]';
                  const IconComp =
                    item.color === 'emerald'
                      ? Users
                      : item.color === 'violet'
                        ? ShieldCheck
                        : item.color === 'teal'
                          ? MessageCircle
                          : Bus;

                  return (
                    <div
                      key={idx}
                      className="p-6 rounded-2xl border border-slate-200/80 bg-white space-y-4"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconStyle}`}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="font-display font-bold text-[15px] text-slate-900">
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed">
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

      case 'team':
        if (team.length === 0) return null;
        return (
          <section key="team" className="bg-[#F7F9FC] py-14 sm:py-16 lg:py-11 border-y border-slate-100">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-10 lg:space-y-7">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <p className="text-[11px] font-bold tracking-wider uppercase text-[#2B70A8]">
                  {homepageSettings.team_kicker}
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-slate-900">
                  {homepageSettings.team_title}
                </h2>
                <p className="text-sm text-slate-500">{homepageSettings.team_subtitle}</p>
              </div>

              <div className="max-w-3xl mx-auto space-y-4">
                {team.map((member) => {
                  const initials = member.name
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase())
                    .join('');
                  const igHref = member.instagram_url ? sanitizeHref(member.instagram_url) : '';
                  return (
                    <div
                      key={member.id}
                      className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 bg-white hover:border-[#2B70A8]/50 transition-colors flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        {member.photo_url ? (
                          <SafeImage
                            src={member.photo_url}
                            alt={member.name}
                            className="w-14 h-14 rounded-full object-cover shrink-0 border border-slate-100"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#2B70A8] to-[#109E61] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                            {initials || 'SO'}
                          </div>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                            {member.name}
                          </h3>
                          <p className="text-xs font-semibold text-[#2B70A8] truncate">
                            {member.role}
                          </p>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed pt-0.5">
                            {member.bio}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {igHref ? (
                          <a
                            href={igHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-8 h-8 rounded-full bg-pink-50 text-pink-600 flex items-center justify-center hover:bg-pink-100 transition-colors"
                            aria-label={`Instagram de ${member.name}`}
                          >
                            <Instagram className="w-4 h-4" />
                          </a>
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-pink-50 text-pink-400 flex items-center justify-center">
                            <Instagram className="w-4 h-4" />
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'pillars':
        return (
          <section key="pillars" className="bg-white py-14 lg:py-11">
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
                          : { box: 'bg-[#EAF3FA] text-[#2B70A8]', dot: 'bg-[#2B70A8]', Icon: Compass };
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
          <section key="testimonials" className="bg-[#F7F9FC] py-16 lg:py-12 border-y border-slate-100">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-8 lg:space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold tracking-wider uppercase text-slate-700">
                  <MessageCircle className="w-3.5 h-3.5 text-[#2B70A8]" />
                  <span>{homepageSettings.testimonials_badge}</span>
                </span>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-slate-900">
                  {homepageSettings.testimonials_title}
                </h2>
                <p className="text-sm text-slate-500">{homepageSettings.testimonials_subtitle}</p>
              </div>

              {/* Barre note moyenne + flèches */}
              <div className="flex items-center justify-center gap-3">
                <div className="inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                  <div className="text-left">
                    <span className="font-display font-extrabold text-sm text-slate-900 tabular-nums">
                      {averageRating} / 5
                    </span>
                    <p className="text-[11px] text-slate-400 leading-none">
                      Avis vérifiés de nos voyageurs
                    </p>
                  </div>
                </div>

                {testimonials.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTestimonialIdx(
                          (prev) => (prev - 1 + testimonials.length) % testimonials.length
                        )
                      }
                      className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600"
                      aria-label="Avis précédent"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTestimonialIdx((prev) => (prev + 1) % testimonials.length)
                      }
                      className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600"
                      aria-label="Avis suivant"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Carte témoignage */}
              {currentTestimonial ? (
                <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: currentTestimonial.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-amber-400" />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{currentTestimonial.published_date}</span>
                      <Quote className="w-4 h-4 text-slate-300" />
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15.5px] text-slate-700 leading-relaxed">
                    « {currentTestimonial.comment} »
                  </p>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#EAF3FA] text-[#2B70A8] font-display font-bold text-xs flex items-center justify-center shrink-0">
                      {currentTestimonial.author_name
                        .split(' ')
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase())
                        .join('')}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-slate-900">
                          {currentTestimonial.author_name}
                        </span>
                        {currentTestimonial.is_verified && (
                          <span className="text-[11px] font-semibold text-[#2B70A8]">✓</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {[currentTestimonial.author_city, currentTestimonial.trip_title]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-xs p-8 text-center space-y-2">
                  <MessageCircle className="w-8 h-8 text-[#2B70A8]/60 mx-auto" />
                  <h3 className="font-display font-bold text-base text-slate-900">
                    Soyez le premier à partager votre expérience
                  </h3>
                  <p className="text-sm text-slate-500">
                    Vous avez voyagé avec {agencyName} ? Partagez votre retour avec notre communauté.
                  </p>
                </div>
              )}

              {/* Points + Bouton laisser un avis */}
              <div className="flex flex-col items-center gap-4">
                {testimonials.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    {testimonials.map((t, idx) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTestimonialIdx(idx)}
                        aria-label={`Afficher l'avis ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeTestimonialIdx ? 'w-6 bg-[#2B70A8]' : 'w-1.5 bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 shadow-xs"
                >
                  <PenLine className="w-3.5 h-3.5" />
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
          <section key="instagram" className="bg-white py-16 lg:py-12">
            <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-8 lg:space-y-6 text-center">
              <div className="space-y-2 max-w-xl mx-auto">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-pink-600">
                  <Instagram className="w-3.5 h-3.5" />
                  <span>{igHandle} · GALERIE INSTAGRAM</span>
                  <ExternalLink className="w-3 h-3" />
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-slate-900">
                  {homepageSettings.instagram_title}
                </h2>
                <p className="text-sm text-slate-500">{homepageSettings.instagram_subtitle}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {instagram.slice(0, 6).map((post) => (
                  <a
                    key={post.id}
                    href={post.post_url ? sanitizeHref(post.post_url) : igHref || '#'}
                    target={post.post_url || igHref ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!post.post_url && !igHref) {
                        e.preventDefault();
                        onNavigate('/sejours');
                      }
                    }}
                    className="group relative aspect-square rounded-2xl overflow-hidden bg-slate-100"
                  >
                    <SafeImage
                      src={post.image_url}
                      alt={post.caption || 'Photo voyage SMART ORGA'}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/45 backdrop-blur-xs text-white flex items-center justify-center">
                      <Instagram className="w-3.5 h-3.5" />
                    </div>
                  </a>
                ))}
              </div>

              <div>
                {igHref ? (
                  <a
                    href={igHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-purple-600 via-pink-500 to-orange-400 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity"
                  >
                    <Instagram className="w-4 h-4" />
                    <span>Suivez-nous sur Instagram {igHandle}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/contact')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-purple-600 via-pink-500 to-orange-400 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity"
                  >
                    <Instagram className="w-4 h-4" />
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
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#2B70A8]">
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
                            <span className="w-6 h-6 rounded-full bg-[#EAF3FA] text-[#2B70A8] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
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
                    <HelpCircle className="w-7 h-7 text-[#2B70A8]/60 mx-auto" />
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
              ? 'bg-white py-12 sm:py-14 lg:py-11'
              : 'bg-[#F7F9FC] py-12 sm:py-14 lg:py-11 border-y border-slate-100'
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

      <ReviewModal isOpen={reviewModalOpen} onClose={() => setReviewModalOpen(false)} />
    </main>
  );
}
