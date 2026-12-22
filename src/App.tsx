import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BookingModal } from './components/BookingModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, LegalPage } from './pages/InfoPages';
import { PrivateTripPage } from './pages/PrivateTripPage';
import { TripDetailPage } from './pages/TripDetailPage';
import type { BootstrapData, TripSummary } from './types/travel';
import { updatePageSeo } from './utils/format';

const LazyAdminPage = lazy(() =>
  import('./pages/AdminPage').then((mod) => ({ default: mod.AdminPage }))
);

export default function App() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [publishedTrips, setPublishedTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [quickBookingTrip, setQuickBookingTrip] = useState<TripSummary | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [bootRes, tripsRes] = await Promise.all([
        fetch('/api/bootstrap', { cache: 'no-store' }),
        fetch('/api/trips?limit=24', { cache: 'no-store' }),
      ]);
      if (!bootRes.ok || !tripsRes.ok) {
        const failedRes = !bootRes.ok ? bootRes : tripsRes;
        let serverMsg = 'Impossible de charger les données.';
        try {
          const errJson = (await failedRes.json()) as { error?: string };
          if (errJson?.error) serverMsg = errJson.error;
        } catch {
          // Garde le message par défaut si la réponse n'est pas en JSON
        }
        throw new Error(serverMsg);
      }
      const [bootJson, tripsJson] = await Promise.all([bootRes.json(), tripsRes.json()]);
      setBootstrap(bootJson);
      setPublishedTrips(tripsJson.trips ?? []);
      setLoadError('');
    } catch (err) {
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : 'Une erreur est survenue lors du chargement du site.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onPop = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((target: string) => {
    const [rawPath, rawSearch] = target.split('?');
    const nextPath = rawPath || '/';
    const nextSearch = rawSearch ? `?${rawSearch}` : '';
    if (
      window.location.pathname !== nextPath ||
      window.location.search !== nextSearch
    ) {
      window.history.pushState({}, '', `${nextPath}${nextSearch}`);
    }
    setLocationState({ pathname: nextPath, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const openTrip = useCallback(
    (slug: string) => {
      navigate(`/sejours/${slug}`);
    },
    [navigate]
  );

  // Mise à jour SEO globale pour les pages statiques / listes
  useEffect(() => {
    if (!bootstrap) return;
    const agency = bootstrap.siteSettings.agency_name || 'AL TOUGHA';
    const { pathname } = locationState;

    if (pathname === '/') {
      updatePageSeo({
        title: `${agency} — Voyages organisés, excursions et circuits sur-mesure`,
        description: bootstrap.homepageSettings.hero_description,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'TravelAgency',
          name: agency,
          description: bootstrap.siteSettings.footer_description,
          url: window.location.origin,
        },
      });
    } else if (pathname === '/sejours') {
      updatePageSeo({
        title: `Tous nos séjours organisés — ${agency}`,
        description:
          'Explorez l\'ensemble des voyages organisés, excursions et circuits touristiques proposés par AL TOUGHA.',
      });
    } else if (pathname === '/voyage-prive') {
      updatePageSeo({
        title: `Voyage privé et devis sur-mesure — ${agency}`,
        description:
          'Organisez un voyage privatisé pour votre groupe, famille ou entreprise avec AL TOUGHA.',
      });
    } else if (pathname === '/a-propos') {
      updatePageSeo({
        title: `À propos — ${agency}`,
        description: bootstrap.siteSettings.footer_description,
      });
    } else if (pathname === '/contact') {
      updatePageSeo({
        title: `Contact & Assistance — ${agency}`,
        description: `Contactez l'équipe ${agency} pour toute demande de voyage ou d'information.`,
      });
    } else if (pathname === '/admin') {
      updatePageSeo({
        title: `Espace Administration — ${agency}`,
        description: `Tableau de bord de gestion ${agency}.`,
      });
    }
  }, [bootstrap, locationState]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="w-8 h-8 border-2 border-[#2B70A8] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Chargement d&apos;AL TOUGHA...</p>
      </div>
    );
  }

  if (loadError || !bootstrap) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-base font-semibold text-slate-800">
          {loadError || 'Service momentanément indisponible.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadData();
          }}
          className="px-5 py-2.5 rounded-xl bg-[#2B70A8] text-white text-sm font-semibold"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const { pathname, search } = locationState;

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
            Chargement de l&apos;administration...
          </div>
        }
      >
        <LazyAdminPage
          bootstrap={bootstrap}
          onRefreshBootstrap={loadData}
          onNavigate={navigate}
        />
      </Suspense>
    );
  }

  const tripSlugMatch = pathname.match(/^\/sejours\/([^/]+)$/);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        siteSettings={bootstrap.siteSettings}
        currentPath={pathname}
        onNavigate={navigate}
      />

      <div className="flex-1">
        {pathname === '/' && (
          <HomePage
            bootstrap={bootstrap}
            allPublishedTrips={publishedTrips}
            onOpenTrip={openTrip}
            onNavigate={navigate}
          />
        )}

        {pathname === '/sejours' && (
          <CatalogPage
            siteSettings={bootstrap.siteSettings}
            categories={bootstrap.categories}
            queryString={search}
            onOpenTrip={openTrip}
            onRequestBooking={(trip) => setQuickBookingTrip(trip)}
          />
        )}

        {tripSlugMatch && (
          <TripDetailPage
            slug={decodeURIComponent(tripSlugMatch[1])}
            siteSettings={bootstrap.siteSettings}
            onOpenTrip={openTrip}
            onNavigate={navigate}
            onRequestBookingCard={(trip) => setQuickBookingTrip(trip)}
          />
        )}

        {pathname === '/voyage-prive' && (
          <PrivateTripPage siteSettings={bootstrap.siteSettings} />
        )}

        {pathname === '/a-propos' && (
          <AboutPage bootstrap={bootstrap} onNavigate={navigate} />
        )}

        {pathname === '/contact' && <ContactPage bootstrap={bootstrap} />}

        {pathname === '/conditions-generales' && (
          <LegalPage
            title="Conditions générales"
            content={bootstrap.siteSettings.terms_content}
          />
        )}

        {pathname === '/confidentialite' && (
          <LegalPage
            title="Politique de confidentialité"
            content={bootstrap.siteSettings.privacy_content}
          />
        )}

        {pathname === '/annulation' && (
          <LegalPage
            title="Politique d'annulation"
            content={bootstrap.siteSettings.cancellation_general_content}
          />
        )}

        {pathname !== '/' &&
          pathname !== '/sejours' &&
          !tripSlugMatch &&
          pathname !== '/voyage-prive' &&
          pathname !== '/a-propos' &&
          pathname !== '/contact' &&
          pathname !== '/conditions-generales' &&
          pathname !== '/confidentialite' &&
          pathname !== '/annulation' && (
            <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
              <h1 className="font-display font-extrabold text-2xl text-slate-900">
                Page introuvable
              </h1>
              <p className="text-sm text-slate-500">
                La page demandée n&apos;existe pas ou a été déplacée.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-5 py-2.5 rounded-xl bg-[#2B70A8] text-white text-sm font-semibold"
              >
                Retour à l&apos;accueil
              </button>
            </div>
          )}
      </div>

      <Footer siteSettings={bootstrap.siteSettings} onNavigate={navigate} />

      <BookingModal
        isOpen={Boolean(quickBookingTrip)}
        onClose={() => setQuickBookingTrip(null)}
        siteSettings={bootstrap.siteSettings}
        trip={quickBookingTrip}
      />
    </div>
  );
}
