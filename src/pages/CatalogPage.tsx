import { useEffect, useState } from 'react';
import { Compass, Filter, Search, X } from 'lucide-react';
import { DetailedSimilarTripCard } from '../components/TripCards';
import { isFrontendSupabaseEnabled } from '../lib/supabaseClient';
import { fetchSupabaseTrips } from '../lib/supabasePublicRead';
import type { SiteSettings, TripCategory, TripSummary } from '../types/travel';

interface CatalogPageProps {
  siteSettings: SiteSettings;
  categories: TripCategory[];
  queryString: string;
  onOpenTrip: (slug: string) => void;
  onRequestBooking: (trip: TripSummary) => void;
}

export function CatalogPage({
  siteSettings,
  categories,
  queryString,
  onOpenTrip,
  onRequestBooking,
}: CatalogPageProps) {
  const initialParams = new URLSearchParams(queryString);
  const [search, setSearch] = useState(initialParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState(initialParams.get('category') ?? '');
  const [selectedRegion, setSelectedRegion] = useState(initialParams.get('region') ?? '');
  const [selectedDestination, setSelectedDestination] = useState('');
  const [onlySpecial, setOnlySpecial] = useState(initialParams.get('special') === '1');
  const [onlyWeekly, setOnlyWeekly] = useState(initialParams.get('weekly') === '1');
  const [onlyFeatured, setOnlyFeatured] = useState(initialParams.get('featured') === '1');
  const [sort, setSort] = useState('order');
  const [page, setPage] = useState(1);

  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [destinations, setDestinations] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const p = new URLSearchParams(queryString);
    setSearch(p.get('q') ?? '');
    setSelectedCategory(p.get('category') ?? '');
    setSelectedRegion(p.get('region') ?? '');
    setOnlySpecial(p.get('special') === '1');
    setOnlyWeekly(p.get('weekly') === '1');
    setOnlyFeatured(p.get('featured') === '1');
    setPage(1);
  }, [queryString]);

  useEffect(() => {
    let active = true;
    const fetchTrips = async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (selectedCategory) params.set('category', selectedCategory);
      if (selectedRegion) params.set('region', selectedRegion);
      if (selectedDestination) params.set('destination', selectedDestination);
      if (onlySpecial) params.set('special', '1');
      if (onlyWeekly) params.set('weekly', '1');
      if (onlyFeatured) params.set('featured', '1');
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', '9');

      try {
        const data = isFrontendSupabaseEnabled
          ? await fetchSupabaseTrips({
              q: search.trim(),
              category: selectedCategory,
              region: selectedRegion,
              destination: selectedDestination,
              special: onlySpecial,
              weekly: onlyWeekly,
              featured: onlyFeatured,
              sort,
              page,
              limit: 9,
            })
          : await (await fetch(`/api/trips?${params.toString()}`)).json();
        if (!active) return;
        setTrips(data.trips ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        setDestinations(data.destinations ?? []);
      } catch {
        if (active) setTrips([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchTrips();
    return () => {
      active = false;
    };
  }, [
    search,
    selectedCategory,
    selectedRegion,
    selectedDestination,
    onlySpecial,
    onlyWeekly,
    onlyFeatured,
    sort,
    page,
  ]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedRegion('');
    setSelectedDestination('');
    setOnlySpecial(false);
    setOnlyWeekly(false);
    setOnlyFeatured(false);
    setSort('order');
    setPage(1);
  };

  return (
    <main className="bg-slate-50/40 min-h-[75vh] py-10 sm:py-14">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-8">
        {/* En-tête catalogue */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-bold tracking-wider uppercase text-[#2C6289]">
              Catalogue SMART ORGA
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900">
              Tous nos séjours & circuits organisés
            </h1>
            <p className="text-sm text-slate-500">
              Filtrez par univers, destination, durée ou tarif pour trouver votre prochaine aventure.
            </p>
          </div>
          <div className="text-sm font-semibold text-slate-700 tabular-nums">
            {total} séjour{total > 1 ? 's' : ''} trouvé{total > 1 ? 's' : ''}
          </div>
        </div>

        {/* Barre de filtres */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher une destination, un circuit, une ville..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
              >
                <option value="">Toutes les catégories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={selectedDestination}
                onChange={(e) => {
                  setSelectedDestination(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
              >
                <option value="">Destinations</option>
                {destinations.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
              >
                <option value="order">Tri recommandé</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
                <option value="recent">Plus récents</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
                <Filter className="w-3.5 h-3.5" />
                Sélections :
              </span>
              {[
                { label: 'À la une', active: onlyFeatured, toggle: () => setOnlyFeatured((v) => !v) },
                { label: 'Voyages de la semaine', active: onlyWeekly, toggle: () => setOnlyWeekly((v) => !v) },
                { label: 'Offres spéciales', active: onlySpecial, toggle: () => setOnlySpecial((v) => !v) },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    chip.toggle();
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    chip.active
                      ? 'bg-[#2C6289] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {(search ||
              selectedCategory ||
              selectedRegion ||
              selectedDestination ||
              onlySpecial ||
              onlyWeekly ||
              onlyFeatured) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <X className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
          </div>
        </div>

        {/* Grille résultats */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[460px] rounded-2xl bg-white border border-slate-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-4">
            <Compass className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display font-bold text-lg text-slate-900">
                Aucun séjour ne correspond à votre recherche
              </h2>
              <p className="text-sm text-slate-500">
                Essayez d&apos;élargir vos critères ou réinitialisez les filtres.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 rounded-xl bg-[#2C6289] text-white text-sm font-semibold"
            >
              Afficher tous les séjours
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trips.map((trip) => (
                <DetailedSimilarTripCard
                  key={trip.id}
                  trip={trip}
                  siteSettings={siteSettings}
                  onOpenTrip={onOpenTrip}
                  onRequestBooking={onRequestBooking}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const p = idx + 1;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`w-9 h-9 rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                        p === page
                          ? 'bg-[#2C6289] text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
