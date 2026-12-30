import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BookingModal } from './components/BookingModal';
import { BrandLogo } from './components/BrandLogo';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { OfflineStatusBanner, PWAInstallPromptBanner } from './components/PWAInstallUI';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, LegalPage } from './pages/InfoPages';
import { PrivateTripPage } from './pages/PrivateTripPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { isFrontendSupabaseEnabled } from './lib/supabaseClient';
import { fetchSupabaseBootstrap } from './lib/supabasePublicRead';
import { usePWASplashDismiss } from './pwa/usePWASplashDismiss';
import type { BootstrapData, TripSummary } from './types/travel';
import {
  OFFICIAL_BOOKING_WHATSAPP,
  OFFICIAL_EMAIL,
  OFFICIAL_PRIMARY_WHATSAPP,
} from '../shared/defaults';
import { buildTelUrl, updatePageSeo } from './utils/format';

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

  usePWASplashDismiss(!loading);

  const loadData = useCallback(async () => {
    try {
      if (isFrontendSupabaseEnabled) {
        const bootJson = await fetchSupabaseBootstrap({ includeTrips: true });
        const { initialTrips, ...rest } = bootJson;
        setBootstrap(rest);
        setPublishedTrips(initialTrips ?? []);
        setLoadError('');
        return;
      }

      const bootRes = await fetch('/api/bootstrap?includeTrips=1', { cache: 'no-store' });
      if (!bootRes.ok) {
        let serverMsg = 'Impossible de charger les données.';
        try {
          const errJson = (await bootRes.json()) as { error?: string };
          if (errJson?.error) serverMsg = errJson.error;
        } catch {
          // Garde le message par défaut si la réponse n'est pas en JSON
        }
        throw new Error(serverMsg);
      }
      const bootJson = (await bootRes.json()) as BootstrapData & {
        initialTrips?: TripSummary[];
      };
      if (Array.isArray(bootJson.initialTrips)) {
        const { initialTrips, ...rest } = bootJson;
        setBootstrap(rest);
        setPublishedTrips(initialTrips);
      } else {
        setBootstrap(bootJson);
        const tripsRes = await fetch('/api/trips?limit=24', { cache: 'no-store' });
        if (tripsRes.ok) {
          const tripsJson = await tripsRes.json();
          setPublishedTrips(tripsJson.trips ?? []);
        }
      }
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
    const agency = bootstrap.siteSettings.agency_name || 'SMART ORGA';
    const { pathname } = locationState;

    if (pathname === '/') {
      const primaryPhone = bootstrap.siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP;
      const bookingPhone = bootstrap.siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP;
      const officialEmail = bootstrap.siteSettings.email || OFFICIAL_EMAIL;
      updatePageSeo({
        title: `${agency} — Voyages organisés, excursions et circuits sur-mesure`,
        description: bootstrap.homepageSettings.hero_description,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'TravelAgency',
          name: agency,
          description: bootstrap.siteSettings.footer_description,
          url: window.location.origin,
          telephone: (buildTelUrl(primaryPhone) || '').replace(/^tel:/, ''),
          email: officialEmail,
          contactPoint: [
            {
              '@type': 'ContactPoint',
              telephone: (buildTelUrl(primaryPhone) || '').replace(/^tel:/, ''),
              contactType: 'customer support',
            },
            {
              '@type': 'ContactPoint',
              telephone: (buildTelUrl(bookingPhone) || '').replace(/^tel:/, ''),
              contactType: 'reservations',
            },
          ],
        },
      });
    } else if (pathname === '/sejours') {
      updatePageSeo({
        title: `Tous nos séjours organisés — ${agency}`,
        description:
          "Explorez l'ensemble des voyages organisés, excursions et circuits touristiques proposés par SMART ORGA.",
      });
    } else if (pathname === '/voyage-prive') {
      updatePageSeo({
        title: `Voyage privé et devis sur-mesure — ${agency}`,
        description:
          'Organisez un voyage privatisé pour votre groupe, famille ou entreprise avec SMART ORGA.',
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
      <div className="min-h-screen bg-white text-slate-900 flex flex-col">
        <div className="border-b border-slate-100">
          <div className="max-w-[1240px] lg:max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 h-[68px] lg:h-[76px] flex items-center justify-between gap-4">
            <BrandLogo alt="Smart Orga" heightClassName="h-[56px] lg:h-[64px]" />
            <div className="hidden md:flex items-center gap-6">
              <div className="h-3 w-14 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-20 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-20 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-16 rounded bg-slate-100 animate-pulse" />
            </div>
            <div className="h-8 w-20 rounded-lg bg-slate-100 animate-pulse" />
          </div>
        </div>
        <div className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="h-6 w-48 rounded-full bg-[#EDF3F7] animate-pulse" />
            <div className="space-y-3">
              <div className="h-10 w-11/12 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-10 w-3/4 rounded-xl bg-slate-100 animate-pulse" />
            </div>
            <div className="h-4 w-5/6 rounded bg-slate-100 animate-pulse" />
            <div className="flex gap-3 pt-2">
              <div className="h-11 w-40 rounded-xl bg-[#2C6289]/20 animate-pulse" />
              <div className="h-11 w-36 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full rounded-3xl bg-slate-100 animate-pulse" />
          </div>
        </div>
        <div className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-slate-100 overflow-hidden bg-white">
              <div className="aspect-video bg-slate-100 animate-pulse" />
              <div className="p-4 space-y-3">
                <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-slate-100 animate-pulse" />
                <div className="h-6 w-1/3 rounded bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError || !bootstrap) {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F8FBFE] via-white to-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center overflow-hidden">
          <img
            src="/pwa-192x192.png"
            alt="Smart Orga"
            className="w-14 h-14 object-contain"
          />
        </div>
        <div className="max-w-sm space-y-1.5">
          <h1 className="font-display text-lg font-bold text-slate-900">
            {isOffline ? 'Connexion Internet requise' : 'Service momentanément indisponible'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isOffline
              ? 'Vous êtes hors connexion. Pour afficher les voyages, prix et disponibilités réels, veuillez vous reconnecter à Internet.'
              : loadError || 'Impossible de charger les données en temps réel.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadData();
          }}
          className="px-5 py-2.5 rounded-xl bg-[#2C6289] hover:bg-[#234f6f] text-white text-sm font-semibold transition-colors"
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
          previewTrips={publishedTrips}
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
                className="px-5 py-2.5 rounded-xl bg-[#2C6289] text-white text-sm font-semibold"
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

      <FloatingWhatsAppButton
        siteSettings={bootstrap.siteSettings}
        hasBottomBar={Boolean(tripSlugMatch)}
        onNavigate={navigate}
      />

      <PWAInstallPromptBanner suppressAutoBanner={Boolean(tripSlugMatch)} />
      <OfflineStatusBanner />
    </div>
  );
}
