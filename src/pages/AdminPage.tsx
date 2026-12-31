import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarCheck,
  Compass,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  GripVertical,
  HelpCircle,
  Home,
  ImagePlus,
  Instagram,
  Layers,
  LayoutDashboard,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquareQuote,
  Plus,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { AdminMobileBottomNav, AdminMobileTopBar } from '../components/admin/AdminMobileNav';
import { AdminMobileTripCard } from '../components/admin/AdminMobileTripCard';
import { AdminToastViewport, useAdminToasts } from '../components/admin/AdminToast';
import { CustomSectionModal } from '../components/admin/CustomSectionModal';
import {
  TeamMemberEditorModal,
  type TeamMemberFormPayload,
} from '../components/admin/TeamMemberEditorModal';
import { AdminErrorBoundary } from '../components/admin/AdminErrorBoundary';
import { TripEditorModal } from '../components/admin/TripEditorModal';
import { BrandLogo } from '../components/BrandLogo';
import { SafeImage } from '../components/SafeImage';
import { TeamMemberAvatar, getSafeExternalInstagramUrl } from '../components/TeamMemberModal';
import { TestimonialAvatar } from '../components/TestimonialAvatar';
import { getSafeInstagramPostUrl, validateInstagramPostUrl } from '../../shared/instagram';
import { FR_LOCALE } from '../i18n/fr';
import {
  getSupabaseBrowserClient,
  isAiStudioPreviewHost,
  isReadOnlyPreview,
  isStagingAppEnv,
} from '../lib/supabaseClient';
import type {
  BookingRecord,
  BookingStatus,
  BootstrapData,
  CustomHomepageSection,
  FaqItem,
  HomepageSectionConfig,
  HomepageSettings,
  InstagramPost,
  SiteSettings,
  TeamMember,
  Testimonial,
  TripCategory,
  TripSummary,
} from '../types/travel';
import { buildWhatsAppUrl, formatMad } from '../utils/format';

interface AdminPageProps {
  bootstrap: BootstrapData;
  previewTrips?: TripSummary[];
  onRefreshBootstrap: () => Promise<void>;
  onNavigate: (path: string) => void;
}

type AdminSection =
  | 'overview'
  | 'trips'
  | 'categories'
  | 'homepage'
  | 'bookings'
  | 'testimonials'
  | 'community'
  | 'settings';

export function AdminPage({
  bootstrap,
  previewTrips,
  onRefreshBootstrap,
  onNavigate,
}: AdminPageProps) {
  const [adminToken, setAdminToken] = useState<string>('');
  const [authMode, setAuthMode] = useState<'supabase' | 'local'>('local');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeConfirm, setPasscodeConfirm] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [envStatus, setEnvStatus] = useState<{
    appEnv: 'staging' | 'production';
    isPreviewEnvironment: boolean;
    readOnly: boolean;
    supabaseAuthConfigured: boolean;
    stagingReady: boolean;
    stagingMissing: string[];
    stagingWarning: string | null;
    blockMessage: string;
  } | null>(null);

  const isPreviewLocked =
    isReadOnlyPreview ||
    Boolean(envStatus?.readOnly) ||
    ((isAiStudioPreviewHost || isStagingAppEnv) &&
      (!envStatus?.stagingReady ||
        authMode !== 'supabase' ||
        !envStatus?.supabaseAuthConfigured));

  const isActiveStaging = Boolean(envStatus?.stagingReady && envStatus?.appEnv === 'staging');

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const { toasts, showToast, dismissToast } = useAdminToasts();
  const [mobileHeroUploading, setMobileHeroUploading] = useState(false);
  const [homepageSaving, setHomepageSaving] = useState(false);

  // Données Admin
  const [kpis, setKpis] = useState({
    totalTrips: 0,
    publishedTrips: 0,
    draftTrips: 0,
    totalBookings: 0,
    newBookings: 0,
    confirmedBookings: 0,
    pendingBookings: 0,
  });
  const [recentBookings, setRecentBookings] = useState<BookingRecord[]>([]);
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [categories, setCategories] = useState<TripCategory[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingFilter, setBookingFilter] = useState('');
  const [internalNotesDraft, setInternalNotesDraft] = useState<Record<number, string>>({});
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [instagram, setInstagram] = useState<InstagramPost[]>([]);

  // Éditeur de voyage
  const [tripEditorOpen, setTripEditorOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<number | null>(null);

  // Sections personnalisées dynamiques de la page d'accueil
  const [customSections, setCustomSections] = useState<CustomHomepageSection[]>([]);
  const [customSectionsTableReady, setCustomSectionsTableReady] = useState(true);
  const [customSectionModalOpen, setCustomSectionModalOpen] = useState(false);
  const [editingCustomSection, setEditingCustomSection] = useState<CustomHomepageSection | null>(null);
  const [customSectionInitialTab, setCustomSectionInitialTab] = useState<'info' | 'trips'>('info');
  const [confirmDeleteSectionId, setConfirmDeleteSectionId] = useState<number | null>(null);
  const [dragSectionId, setDragSectionId] = useState<number | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<number | null>(null);
  const [reorderingSections, setReorderingSections] = useState(false);

  // Formulaires locaux
  const [homeDraft, setHomeDraft] = useState<HomepageSettings>(bootstrap.homepageSettings);
  const [sectionsDraft, setSectionsDraft] = useState<HomepageSectionConfig[]>(bootstrap.homepageSections);
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(bootstrap.siteSettings);

  // Nouveau / édition rapide Catégorie, Avis, Équipe, FAQ, IG
  const [newCategoryTitle, setNewCategoryTitle] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');
  const [teamEditorOpen, setTeamEditorOpen] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<TeamMember | null>(null);
  const [newTestAuthor, setNewTestAuthor] = useState('');
  const [newTestCity, setNewTestCity] = useState('');
  const [newTestTrip, setNewTestTrip] = useState('');
  const [newTestComment, setNewTestComment] = useState('');
  const [newTestPhotoUrl, setNewTestPhotoUrl] = useState('');
  const [newTestPhotoUploading, setNewTestPhotoUploading] = useState(false);
  const [newTestSaving, setNewTestSaving] = useState(false);
  const [editingTestId, setEditingTestId] = useState<number | null>(null);
  const [editTestDraft, setEditTestDraft] = useState<{
    author_name: string;
    author_city: string;
    trip_title: string;
    rating: number;
    comment: string;
    photo_url: string;
    published_date: string;
    is_verified: boolean;
    is_published: boolean;
    sort_order: number;
  } | null>(null);
  const [editTestPhotoUploading, setEditTestPhotoUploading] = useState(false);
  const [editTestSaving, setEditTestSaving] = useState(false);
  const [newIgImageUrl, setNewIgImageUrl] = useState('');
  const [newIgPostUrl, setNewIgPostUrl] = useState('');
  const [newIgCaption, setNewIgCaption] = useState('');
  const [newIgUploading, setNewIgUploading] = useState(false);
  const [newIgSaving, setNewIgSaving] = useState(false);
  const [editingIgId, setEditingIgId] = useState<number | null>(null);
  const [editIgDraft, setEditIgDraft] = useState<{
    image_url: string;
    post_url: string;
    caption: string;
    sort_order: number;
    is_published: boolean;
  } | null>(null);
  const [editIgUploading, setEditIgUploading] = useState(false);
  const [editIgSaving, setEditIgSaving] = useState(false);

  const clearExpiredSession = useCallback(async () => {
    if (authMode === 'supabase') {
      const sb = getSupabaseBrowserClient();
      if (sb) {
        await sb.auth.signOut().catch(() => {});
      }
    }
    setAdminToken('');
    setAdminEmail('');
  }, [authMode]);

  const adminRequest = async (url: string, init: RequestInit): Promise<boolean> => {
    if (isPreviewLocked) {
      showToast('Mode lecture seule : aucune modification possible dans cet aperçu.', 'error');
      return false;
    }
    try {
      const res = await fetch(url, init);
      if (res.status === 401) {
        await clearExpiredSession();
        showToast('Session expirée. Veuillez vous reconnecter.', 'error');
        return false;
      }
      if (!res.ok) {
        let errMsg = "Une erreur est survenue lors de l'enregistrement.";
        let errDetail: string | undefined;
        try {
          const j = (await res.json()) as { error?: string; detail?: string };
          if (j?.error) errMsg = j.error;
          if (j?.detail) errDetail = j.detail;
        } catch {
          // Ignore parse error
        }
        showToast(errMsg, 'error', errDetail);
        return false;
      }
      return true;
    } catch {
      showToast('Erreur réseau lors de la communication avec le serveur.', 'error');
      return false;
    }
  };

  const savedMobileHeroUrl = (bootstrap.homepageSettings.mobile_hero_image_url || '').trim();
  const draftMobileHeroUrl = (homeDraft.mobile_hero_image_url || '').trim();
  const mobileHeroHasUnsavedChange = draftMobileHeroUrl !== savedMobileHeroUrl;
  const mobileHeroColumnReady = bootstrap.mobileHeroColumnReady !== false;
  const testimonialPhotoColumnReady = bootstrap.testimonialPhotoColumnReady !== false;

  useEffect(() => {
    setHomeDraft(bootstrap.homepageSettings);
    setSectionsDraft(bootstrap.homepageSections);
    setSiteDraft(bootstrap.siteSettings);
  }, [bootstrap]);

  useEffect(() => {
    if (!authChecked || !isPreviewLocked) return;
    const liveTrips = previewTrips ?? [];
    const publishedCount =
      typeof bootstrap.totalPublishedTrips === 'number'
        ? bootstrap.totalPublishedTrips
        : liveTrips.length;
    setTrips(liveTrips);
    setCategories(bootstrap.categories);
    setBookings([]);
    setRecentBookings([]);
    setTestimonials(bootstrap.testimonials);
    setTeam(bootstrap.team);
    setFaqs(bootstrap.faqs);
    setInstagram(bootstrap.instagram);
    setCustomSections(bootstrap.customSections ?? []);
    setCustomSectionsTableReady(bootstrap.customSectionsTableReady !== false);
    setKpis({
      totalTrips: publishedCount,
      publishedTrips: publishedCount,
      draftTrips: 0,
      totalBookings: 0,
      newBookings: 0,
      confirmedBookings: 0,
      pendingBookings: 0,
    });
  }, [authChecked, isPreviewLocked, bootstrap, previewTrips]);

  useEffect(() => {
    if (!isPreviewLocked) return;
    if (tripEditorOpen || customSectionModalOpen || teamEditorOpen) {
      setTripEditorOpen(false);
      setCustomSectionModalOpen(false);
      setTeamEditorOpen(false);
      showToast('Mode lecture seule : aucune modification possible dans cet aperçu.', 'error');
    }
  }, [isPreviewLocked, tripEditorOpen, customSectionModalOpen, teamEditorOpen, showToast]);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    const checkStatus = async () => {
      try {
        const res = await fetch('/api/auth/status');
        const data = await res.json();
        if (!active) return;

        const mode: 'supabase' | 'local' = data.mode === 'supabase' ? 'supabase' : 'local';
        const nextEnvStatus = {
          appEnv: (data.appEnv === 'staging' ? 'staging' : 'production') as 'staging' | 'production',
          isPreviewEnvironment: Boolean(data.isPreviewEnvironment),
          readOnly: Boolean(data.readOnly),
          supabaseAuthConfigured: Boolean(data.supabaseAuthConfigured),
          stagingReady: Boolean(data.stagingReady),
          stagingMissing: Array.isArray(data.stagingMissing) ? data.stagingMissing : [],
          stagingWarning: typeof data.stagingWarning === 'string' ? data.stagingWarning : null,
          blockMessage: typeof data.blockMessage === 'string' ? data.blockMessage : '',
        };
        setAuthMode(mode);
        setNeedsSetup(Boolean(data.needsSetup));
        setEnvStatus(nextEnvStatus);

        const isBlockedInPreview =
          isReadOnlyPreview ||
          nextEnvStatus.readOnly ||
          ((isAiStudioPreviewHost || isStagingAppEnv) &&
            (!nextEnvStatus.stagingReady ||
              mode !== 'supabase' ||
              !nextEnvStatus.supabaseAuthConfigured));

        if (isBlockedInPreview) {
          return;
        }

        if (mode === 'supabase') {
          const sb = getSupabaseBrowserClient();
          if (sb) {
            const verifyAndApplySession = async (token: string, fallbackEmail = '') => {
              if (!token) {
                if (active) {
                  setAdminToken('');
                  setAdminEmail('');
                }
                return;
              }
              const verifyRes = await fetch('/api/auth/status', {
                headers: { Authorization: `Bearer ${token}` },
              });
              const verifyJson = await verifyRes.json();
              if (!active) return;
              if (verifyJson.authenticated) {
                setAdminToken(token);
                setAdminEmail(verifyJson.userEmail || fallbackEmail);
              } else {
                await sb.auth.signOut();
                setAdminToken('');
                setAdminEmail('');
              }
            };

            const { data: sessionData } = await sb.auth.getSession();
            if (sessionData.session?.access_token) {
              await verifyAndApplySession(
                sessionData.session.access_token,
                sessionData.session.user?.email || ''
              );
            }

            const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
              if (!active) return;
              if (event === 'SIGNED_OUT' || !session?.access_token) {
                setAdminToken('');
                setAdminEmail('');
              } else if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
                void verifyAndApplySession(session.access_token, session.user?.email || '');
              }
            });
            unsubscribeAuth = () => sub.subscription.unsubscribe();
          }
        }
      } catch {
        // En cas d'indisponibilité API, on garde l'état par défaut sans contourner les gardes
      } finally {
        if (active) setAuthChecked(true);
      }
    };
    void checkStatus();
    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  const loadAdminData = useCallback(
    async (token: string) => {
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const responses = await Promise.all([
          fetch('/api/admin/overview', { headers }),
          fetch('/api/admin/trips', { headers }),
          fetch('/api/admin/categories', { headers }),
          fetch('/api/admin/bookings', { headers }),
          fetch('/api/admin/testimonials', { headers }),
          fetch('/api/admin/team', { headers }),
          fetch('/api/admin/faqs', { headers }),
          fetch('/api/admin/instagram', { headers }),
          fetch('/api/admin/custom-sections', { headers }),
        ]);

        if (responses.some((r) => r.status === 401)) {
          await clearExpiredSession();
          showToast('Session expirée. Veuillez vous reconnecter.', 'error');
          return;
        }

        const failedRes = responses.find((r) => !r.ok);
        if (failedRes) {
          let errMsg = 'Impossible de charger les données du tableau de bord.';
          try {
            const errJson = (await failedRes.json()) as { error?: string };
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // Ignore parse error
          }
          showToast(errMsg, 'error');
          return;
        }

        const [ov, tr, cat, bk, ts, tm, fq, ig, cs] = await Promise.all(responses.map((r) => r.json()));

        if (ov.kpis) setKpis(ov.kpis);
        setRecentBookings(ov.recentBookings ?? []);
        setTrips(tr.trips ?? []);
        setCategories(cat.categories ?? []);
        const nextBookings = (bk.bookings ?? []) as BookingRecord[];
        setBookings(nextBookings);
        setInternalNotesDraft((prev) => {
          const updated: Record<number, string> = {};
          for (const item of nextBookings) {
            updated[item.id] = prev[item.id] ?? item.internal_notes ?? '';
          }
          return updated;
        });
        setTestimonials(ts.testimonials ?? []);
        setTeam(tm.team ?? []);
        setFaqs(fq.faqs ?? []);
        setInstagram(ig.posts ?? []);
        setCustomSections(cs.sections ?? []);
        setCustomSectionsTableReady(cs.tableReady !== false);
      } catch {
        showToast('Erreur réseau lors du chargement des données.', 'error');
      }
    },
    [clearExpiredSession, showToast]
  );

  useEffect(() => {
    if (adminToken) {
      loadAdminData(adminToken);
    }
  }, [adminToken, loadAdminData]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);

    try {
      if (authMode === 'supabase') {
        const sb = getSupabaseBrowserClient();
        if (!sb) {
          setAuthError(
            'Configuration frontend Supabase incomplète (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'
          );
          return;
        }
        const { data: signInData, error: signInError } = await sb.auth.signInWithPassword({
          email: emailInput.trim(),
          password: passcodeInput,
        });
        if (signInError || !signInData.session?.access_token) {
          setAuthError('E-mail ou mot de passe incorrect.');
          return;
        }
        const token = signInData.session.access_token;
        const verifyRes = await fetch('/api/auth/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const verifyJson = await verifyRes.json();
        if (!verifyJson.authenticated) {
          await sb.auth.signOut();
          setAuthError('Ce compte ne dispose pas des droits administrateur.');
          return;
        }
        setAdminEmail(verifyJson.userEmail || signInData.user?.email || '');
        setPasscodeInput('');
        setAdminToken(token);
        return;
      }

      if (needsSetup) {
        if (passcodeInput.length < 8) {
          setAuthError('Le mot de passe doit contenir au moins 8 caractères.');
          return;
        }
        if (passcodeInput !== passcodeConfirm) {
          setAuthError('Les deux mots de passe ne correspondent pas.');
          return;
        }
      }

      const res = await fetch(needsSetup ? '/api/auth/setup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentification refusée.');
        return;
      }
      setNeedsSetup(false);
      setPasscodeInput('');
      setPasscodeConfirm('');
      setAdminToken(data.token);
    } catch {
      setAuthError('Erreur réseau lors de la connexion.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (authMode === 'supabase') {
      const sb = getSupabaseBrowserClient();
      if (sb) {
        await sb.auth.signOut();
      }
    }
    setAdminToken('');
    setAdminEmail('');
  };

  const uploadSingleImage = async (
    file: File,
    variant: 'card' | 'large' = 'card'
  ): Promise<string | null> => {
    if (isPreviewLocked) {
      showToast('Mode lecture seule : téléversement désactivé dans cet aperçu.', 'error');
      return null;
    }
    try {
      const fd = new FormData();
      fd.append('files', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fd,
      });
      if (res.status === 401) {
        await clearExpiredSession();
        showToast('Session expirée. Veuillez vous reconnecter.', 'error');
        return null;
      }
      let data: {
        error?: string;
        detail?: string;
        images?: Array<{ url_card?: string; url_large?: string }>;
      } = {};
      try {
        data = await res.json();
      } catch {
        // Ignore parse error
      }
      const pickedUrl =
        variant === 'large'
          ? data.images?.[0]?.url_large || data.images?.[0]?.url_card
          : data.images?.[0]?.url_card;
      if (!res.ok || !pickedUrl) {
        showToast(
          data.error || `Échec du téléversement de « ${file.name} ».`,
          'error',
          data.detail
        );
        return null;
      }
      return pickedUrl;
    } catch {
      showToast(`Erreur réseau lors du téléversement de « ${file.name} ».`, 'error');
      return null;
    }
  };

  const handleTestimonialPhotoUpload = async (file: File): Promise<string | null> => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      showToast('Format non supporté. Utilisez JPG, PNG ou WebP.', 'error');
      return null;
    }
    return uploadSingleImage(file, 'card');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Vérification de l&apos;accès...
      </div>
    );
  }

  if (!adminToken && !isPreviewLocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm w-full max-w-md p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="flex justify-center pb-1">
              <BrandLogo
                src={bootstrap.siteSettings.logo_url}
                alt={bootstrap.siteSettings.agency_name || 'Smart Orga'}
                heightClassName="h-[80px]"
                customImgClassName="h-12 w-auto max-w-[180px] object-contain"
              />
            </div>
            <h1 className="font-display font-extrabold text-xl text-slate-900">
              {needsSetup ? 'Configuration initiale Administrateur' : `Administration ${bootstrap.siteSettings.agency_name}`}
            </h1>
            {isActiveStaging && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Environnement STAGING</span>
              </div>
            )}
            <p className="text-xs text-slate-500 leading-relaxed">
              {needsSetup
                ? 'Définissez le mot de passe principal pour sécuriser le tableau de bord d\'administration.'
                : 'Connectez-vous pour gérer les séjours, les réservations et le contenu du site.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'supabase' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Adresse e-mail administrateur
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@mondomaine.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {authMode === 'supabase'
                  ? 'Mot de passe'
                  : needsSetup
                    ? 'Nouveau mot de passe (min. 8 caractères)'
                    : 'Mot de passe administrateur'}
              </label>
              <input
                type="password"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
              />
            </div>

            {authMode === 'local' && needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirmer le mot de passe
                </label>
                <input
                  type="password"
                  required
                  value={passcodeConfirm}
                  onChange={(e) => setPasscodeConfirm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {authSubmitting
                ? 'Connexion...'
                : authMode === 'local' && needsSetup
                  ? 'Activer et accéder au tableau de bord'
                  : 'Se connecter'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full text-xs text-slate-500 hover:text-slate-800 inline-flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retourner au site public</span>
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'trips', label: 'Voyages', icon: Compass },
    { id: 'categories', label: 'Catégories', icon: FolderTree },
    { id: 'homepage', label: 'Page d\'accueil', icon: Home },
    { id: 'bookings', label: 'Réservations', icon: CalendarCheck },
    { id: 'testimonials', label: 'Avis clients', icon: MessageSquareQuote },
    { id: 'community', label: 'Équipe, FAQ & IG', icon: Users },
    { id: 'settings', label: 'Paramètres', icon: Settings },
  ];

  const statusBadgeClass = (status: BookingStatus) => {
    switch (status) {
      case 'confirmee':
        return 'bg-emerald-50 text-[#109E61] border-emerald-200';
      case 'en_cours':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'refusee':
      case 'annulee':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-[#EDF3F7] text-[#2C6289] border-sky-200';
    }
  };

  const activeSectionLabel = navItems.find((n) => n.id === activeSection)?.label || 'Administration';

  const handleOpenCreateTrip = () => {
    setEditingTripId(null);
    setTripEditorOpen(true);
  };

  const handleToggleTripStatus = async (t: TripSummary) => {
    const ok = await adminRequest(`/api/admin/trips/${t.id}/flags`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status: t.status === 'published' ? 'draft' : 'published',
      }),
    });
    if (!ok) return;
    await loadAdminData(adminToken);
    await onRefreshBootstrap();
    showToast(
      t.status === 'published'
        ? 'Voyage passé en brouillon avec succès !'
        : 'Voyage publié avec succès !'
    );
  };

  const handleToggleTripFlag = async (
    t: TripSummary,
    flag: 'is_featured' | 'is_weekly' | 'is_special_offer'
  ) => {
    const active = Boolean(t[flag]);
    const ok = await adminRequest(`/api/admin/trips/${t.id}/flags`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ [flag]: !active }),
    });
    if (!ok) return;
    await loadAdminData(adminToken);
    await onRefreshBootstrap();
    showToast('Mise en avant enregistrée avec succès !');
  };

  const handleDeleteTrip = async (tripId: number) => {
    const ok = await adminRequest(`/api/admin/trips/${tripId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!ok) return;
    await loadAdminData(adminToken);
    await onRefreshBootstrap();
    showToast('Voyage supprimé avec succès !');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Barre supérieure mobile (< 768px uniquement) */}
      <AdminMobileTopBar
        logoUrl={bootstrap.siteSettings.logo_url}
        agencyName={bootstrap.siteSettings.agency_name || 'Smart Orga'}
        activeLabel={activeSectionLabel}
        isPreviewLocked={isPreviewLocked}
        isActiveStaging={isActiveStaging}
        onCreateTrip={handleOpenCreateTrip}
        onNavigateHome={() => onNavigate('/')}
      />

      {/* Barre latérale (Tablette & Desktop >= 768px uniquement) */}
      <aside className="hidden md:flex lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex-col justify-between">
        <div className="p-4 sm:p-5 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo
                src={bootstrap.siteSettings.logo_url}
                alt={bootstrap.siteSettings.agency_name || 'Smart Orga'}
                heightClassName="h-[46px]"
                customImgClassName="h-8 w-auto max-w-[120px] object-contain"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500 truncate">
                  Administration
                </p>
                {isPreviewLocked ? (
                  <p className="mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-bold uppercase tracking-wide text-amber-800 whitespace-nowrap">
                    Aperçu
                  </p>
                ) : (
                  isActiveStaging && (
                    <p className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold uppercase tracking-wide text-amber-800 whitespace-nowrap">
                      STAGING
                    </p>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Voir le site
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#EDF3F7] text-[#2C6289] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-100 space-y-2">
          {isPreviewLocked ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-800">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Aperçu en lecture seule</span>
            </div>
          ) : (
            <>
              {adminEmail && (
                <p className="px-3 text-[11px] text-slate-400 truncate" title={adminEmail}>
                  {adminEmail}
                </p>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Contenu principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="hidden md:flex bg-white border-b border-slate-200 px-5 sm:px-8 h-16 items-center justify-between gap-4">
          <h1 className="font-display font-bold text-base sm:text-lg text-slate-900">
            {activeSectionLabel}
          </h1>
          <div className="flex items-center gap-3">
            {isPreviewLocked ? (
              <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Lecture seule</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleOpenCreateTrip}
                className="px-3.5 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nouveau voyage</span>
              </button>
            )}
          </div>
        </header>

        {isPreviewLocked && (
          <div className="mx-4 md:mx-8 mt-4 md:mt-5 max-w-[1180px] rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 md:px-4 text-xs text-amber-900 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">Aperçu en lecture seule</span> — Données publiques chargées
              en direct depuis votre projet Supabase existant. Aucun ajout, modification ou
              suppression n&apos;est possible dans AI Studio Preview. Les réservations clients,
              brouillons et avis en attente restent protégés par les règles RLS et accessibles
              uniquement dans le Dashboard authentifié en production.
            </div>
          </div>
        )}

        <div className="p-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:p-8 md:pb-8 space-y-6 md:space-y-8 max-w-[1180px] w-full overflow-x-hidden md:overflow-x-visible">
          {/* 1. VUE D'ENSEMBLE */}
          {activeSection === 'overview' && (
            <div className="space-y-5 md:space-y-8">
              {/* Grille KPI mobile (< 768px) */}
              <div className="md:hidden space-y-2.5">
                {isPreviewLocked ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveSection('trips')}
                        className="p-4 rounded-2xl bg-white border border-slate-200/85 text-left space-y-1 active:bg-slate-50"
                      >
                        <p className="text-[11.5px] font-medium text-slate-500">Voyages publiés</p>
                        <p className="font-display font-extrabold text-[28px] leading-none text-slate-900 tabular-nums">
                          {kpis.publishedTrips}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection('categories')}
                        className="p-4 rounded-2xl bg-white border border-slate-200/85 text-left space-y-1 active:bg-slate-50"
                      >
                        <p className="text-[11.5px] font-medium text-slate-500">Catégories</p>
                        <p className="font-display font-extrabold text-[28px] leading-none text-slate-900 tabular-nums">
                          {categories.length}
                        </p>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Avis', val: String(testimonials.length), target: 'testimonials' as AdminSection },
                        { label: 'Équipe', val: String(team.length), target: 'community' as AdminSection },
                        { label: 'FAQ', val: String(faqs.length), target: 'community' as AdminSection },
                      ].map((k) => (
                        <button
                          key={k.label}
                          type="button"
                          onClick={() => setActiveSection(k.target)}
                          className="p-3 rounded-xl bg-white border border-slate-200/85 text-left space-y-0.5 active:bg-slate-50"
                        >
                          <p className="text-[11px] font-medium text-slate-500 truncate">{k.label}</p>
                          <p className="font-display font-extrabold text-xl text-slate-900 tabular-nums">
                            {k.val}
                          </p>
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-amber-900">Brouillons</span>
                        <span className="text-[11px] font-bold text-amber-800">Protégé</span>
                      </div>
                      <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-amber-900">Demandes</span>
                        <span className="text-[11px] font-bold text-amber-800">Protégé</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveSection('bookings')}
                        className="p-4 rounded-2xl bg-[#2C6289] text-white text-left space-y-1.5 active:bg-[#234F6F] shadow-xs"
                      >
                        <p className="text-[11.5px] font-medium text-white/80">Nouvelles demandes</p>
                        <p className="font-display font-extrabold text-[30px] leading-none tabular-nums">
                          {kpis.newBookings}
                        </p>
                        <p className="text-[11px] text-white/75 tabular-nums">
                          {kpis.totalBookings} au total
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection('trips')}
                        className="p-4 rounded-2xl bg-white border border-slate-200/85 text-left space-y-1.5 active:bg-slate-50"
                      >
                        <p className="text-[11.5px] font-medium text-slate-500">Voyages publiés</p>
                        <p className="font-display font-extrabold text-[30px] leading-none text-slate-900 tabular-nums">
                          {kpis.publishedTrips}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {kpis.draftTrips} brouillon{kpis.draftTrips > 1 ? 's' : ''}
                        </p>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveSection('trips')}
                        className="p-3 rounded-xl bg-white border border-slate-200/85 text-left space-y-0.5 active:bg-slate-50"
                      >
                        <p className="text-[11px] font-medium text-slate-500 truncate">Total voyages</p>
                        <p className="font-display font-extrabold text-xl text-slate-900 tabular-nums">
                          {kpis.totalTrips}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingFilter('en_cours');
                          setActiveSection('bookings');
                        }}
                        className="p-3 rounded-xl bg-white border border-slate-200/85 text-left space-y-0.5 active:bg-slate-50"
                      >
                        <p className="text-[11px] font-medium text-slate-500 truncate">En cours</p>
                        <p className="font-display font-extrabold text-xl text-slate-900 tabular-nums">
                          {kpis.pendingBookings}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingFilter('confirmee');
                          setActiveSection('bookings');
                        }}
                        className="p-3 rounded-xl bg-white border border-slate-200/85 text-left space-y-0.5 active:bg-slate-50"
                      >
                        <p className="text-[11px] font-medium text-slate-500 truncate">Confirmées</p>
                        <p className="font-display font-extrabold text-xl text-[#109E61] tabular-nums">
                          {kpis.confirmedBookings}
                        </p>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Grille KPI Tablette & Desktop (>= 768px — inchangée) */}
              <div className="hidden md:grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {(isPreviewLocked
                  ? [
                      { label: 'Voyages publiés', val: String(kpis.publishedTrips) },
                      { label: 'Catégories', val: String(categories.length) },
                      { label: 'Avis publiés', val: String(testimonials.length) },
                      { label: 'Équipe', val: String(team.length) },
                      { label: 'FAQ', val: String(faqs.length) },
                      { label: 'Brouillons', val: 'Protégé' },
                      { label: 'Réservations', val: 'Protégé' },
                    ]
                  : [
                      { label: 'Total voyages', val: kpis.totalTrips },
                      { label: 'Publiés', val: kpis.publishedTrips },
                      { label: 'Brouillons', val: kpis.draftTrips },
                      { label: 'Réservations', val: kpis.totalBookings },
                      { label: 'Nouvelles', val: kpis.newBookings },
                      { label: 'En cours', val: kpis.pendingBookings },
                      { label: 'Confirmées', val: kpis.confirmedBookings },
                    ]
                ).map((k) => (
                  <div
                    key={k.label}
                    className="p-4 rounded-xl bg-white border border-slate-200/80 space-y-1"
                  >
                    <p className="text-[11px] font-medium text-slate-500">{k.label}</p>
                    <p
                      className={`font-display font-extrabold tabular-nums ${
                        k.val === 'Protégé'
                          ? 'text-sm text-amber-700 pt-1.5'
                          : 'text-2xl text-slate-900'
                      }`}
                    >
                      {k.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-4 py-3.5 md:px-5 md:py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm text-slate-900">
                    Dernières demandes de réservation
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('bookings')}
                    className="min-h-[36px] px-2 flex items-center text-xs font-semibold text-[#2C6289] hover:underline whitespace-nowrap"
                  >
                    Tout voir
                  </button>
                </div>
                {isPreviewLocked ? (
                  <div className="p-5 md:p-6 text-center space-y-2">
                    <Lock className="w-5 h-5 text-amber-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-800">
                      Données privées protégées par Supabase RLS
                    </p>
                    <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                      Les demandes de réservation contiennent des informations personnelles clients
                      (nom, téléphone, e-mail). Elles ne sont accessibles qu&apos;après connexion
                      administrateur sur le Dashboard de production.
                    </p>
                  </div>
                ) : recentBookings.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 text-center">
                    Aucune demande reçue pour le moment.
                  </p>
                ) : (
                  <>
                    {/* Cartes mobile (< 768px) */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {recentBookings.map((b) => (
                        <div key={b.id} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-display font-bold text-[14px] text-slate-900 truncate">
                                {b.customer_name}
                              </p>
                              <a
                                href={`tel:${b.customer_phone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center text-xs font-semibold text-[#2C6289] tabular-nums mt-0.5"
                              >
                                {b.customer_phone}
                              </a>
                            </div>
                            <span
                              className={`shrink-0 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${statusBadgeClass(
                                b.status
                              )}`}
                            >
                              {FR_LOCALE.bookingStatuses[b.status]}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-snug">
                            <span className="font-medium text-slate-800">
                              {b.trip_title_snapshot}
                            </span>{' '}
                            <span className="text-slate-400 tabular-nums">
                              · {b.participants_count} pers.
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Liste Tablette & Desktop (>= 768px — inchangée) */}
                    <div className="hidden md:block divide-y divide-slate-100">
                      {recentBookings.map((b) => (
                        <div
                          key={b.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {b.customer_name} · <span className="text-slate-500">{b.customer_phone}</span>
                            </p>
                            <p className="text-slate-500">
                              {b.trip_title_snapshot} ({b.participants_count} pers.)
                            </p>
                          </div>
                          <span
                            className={`self-start sm:self-auto px-2.5 py-1 rounded-md border font-semibold ${statusBadgeClass(
                              b.status
                            )}`}
                          >
                            {FR_LOCALE.bookingStatuses[b.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 2. VOYAGES */}
          {activeSection === 'trips' && (
            <>
              {/* Liste en cartes mobile (< 768px) */}
              <div className="md:hidden space-y-3">
                {trips.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                    <Compass className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700">
                      Aucun voyage dans le catalogue
                    </p>
                  </div>
                ) : (
                  trips.map((t) => (
                    <AdminMobileTripCard
                      key={t.id}
                      trip={t}
                      onEdit={(id) => {
                        setEditingTripId(id);
                        setTripEditorOpen(true);
                      }}
                      onToggleStatus={handleToggleTripStatus}
                      onToggleFlag={handleToggleTripFlag}
                      onDelete={handleDeleteTrip}
                    />
                  ))
                )}
              </div>

              {/* Tableau Tablette & Desktop (>= 768px — inchangé) */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Voyage</th>
                        <th className="px-4 py-3 font-semibold">Prix</th>
                        <th className="px-4 py-3 font-semibold">Statut</th>
                        <th className="px-4 py-3 font-semibold">Mises en avant</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trips.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <SafeImage
                                src={t.primary_image_thumb || t.primary_image_card}
                                alt={t.title}
                                className="w-16 aspect-video rounded-lg object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-slate-900 line-clamp-1">{t.title}</p>
                                  {t.is_demo && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                                      Démo
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400">
                                  {t.destination} · {t.duration_label}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                            {formatMad(t.base_price)} MAD
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => handleToggleTripStatus(t)}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                                t.status === 'published'
                                  ? 'bg-emerald-50 text-[#109E61] border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {t.status === 'published' ? 'Publié' : 'Brouillon'}
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              {(
                                [
                                  { key: 'is_featured', label: 'Une' },
                                  { key: 'is_weekly', label: 'Semaine' },
                                  { key: 'is_special_offer', label: 'Promo' },
                                ] as const
                              ).map((fl) => {
                                const active = Boolean(t[fl.key]);
                                return (
                                  <button
                                    key={fl.key}
                                    type="button"
                                    onClick={() => handleToggleTripFlag(t, fl.key)}
                                    className={`px-2 py-0.5 rounded border font-semibold ${
                                      active
                                        ? 'bg-[#EDF3F7] text-[#2C6289] border-sky-200'
                                        : 'bg-white text-slate-400 border-slate-200'
                                    }`}
                                  >
                                    {fl.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTripId(t.id);
                                setTripEditorOpen(true);
                              }}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Modifier"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTrip(t.id)}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 3. CATÉGORIES */}
          {activeSection === 'categories' && (
            <div className="space-y-4 md:space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 flex flex-col md:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Titre de la catégorie *"
                  value={newCategoryTitle}
                  onChange={(e) => setNewCategoryTitle(e.target.value)}
                  className="flex-1 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3.5 py-2 text-base md:text-sm"
                />
                <input
                  type="text"
                  placeholder="Courte description"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="flex-1 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3.5 py-2 text-base md:text-sm"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCategoryTitle.trim()) {
                      showToast('Veuillez saisir le titre de la catégorie.', 'error');
                      return;
                    }
                    const ok = await adminRequest('/api/admin/categories', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${adminToken}`,
                      },
                      body: JSON.stringify({
                        title: newCategoryTitle,
                        description: newCategoryDesc,
                        sort_order: categories.length + 1,
                      }),
                    });
                    if (!ok) return;
                    setNewCategoryTitle('');
                    setNewCategoryDesc('');
                    await loadAdminData(adminToken);
                    await onRefreshBootstrap();
                    showToast('Catégorie créée avec succès !');
                  }}
                  className="w-full md:w-auto min-h-[44px] md:min-h-0 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-sm md:text-xs font-semibold whitespace-nowrap"
                >
                  Ajouter
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-slate-900 min-w-0 truncate">
                        {cat.title}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await adminRequest(`/api/admin/categories/${cat.id}`, {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${adminToken}`,
                              },
                              body: JSON.stringify({ ...cat, is_active: !cat.is_active }),
                            });
                            if (!ok) return;
                            await loadAdminData(adminToken);
                            await onRefreshBootstrap();
                            showToast(
                              cat.is_active
                                ? 'Catégorie masquée avec succès !'
                                : 'Catégorie activée avec succès !'
                            );
                          }}
                          className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 rounded-lg border border-slate-200 text-slate-600 flex items-center justify-center"
                          title={cat.is_active ? 'Désactiver' : 'Activer'}
                        >
                          {cat.is_active ? (
                            <Eye className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#109E61]" />
                          ) : (
                            <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await adminRequest(`/api/admin/categories/${cat.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${adminToken}` },
                            });
                            if (!ok) return;
                            await loadAdminData(adminToken);
                            await onRefreshBootstrap();
                            showToast('Catégorie supprimée avec succès !');
                          }}
                          className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 rounded-lg text-red-500 hover:bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">{cat.description}</p>
                    <label className="cursor-pointer min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2C6289]">
                      <ImagePlus className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      <span>Changer l&apos;image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="sr-only"
                        onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const url = await uploadSingleImage(file);
                          if (!url) return;
                          const ok = await adminRequest(`/api/admin/categories/${cat.id}`, {
                            method: 'PUT',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminToken}`,
                            },
                            body: JSON.stringify({ ...cat, image_url: url }),
                          });
                          if (!ok) return;
                          await loadAdminData(adminToken);
                          await onRefreshBootstrap();
                          showToast('Image remplacée avec succès !');
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. PAGE D'ACCUEIL */}
          {activeSection === 'homepage' && (
            <div className="space-y-4 md:space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900">
                  Textes de la section Hero & Accueil
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Badge supérieur Hero
                    </label>
                    <input
                      type="text"
                      value={homeDraft.hero_badge}
                      onChange={(e) => setHomeDraft({ ...homeDraft, hero_badge: e.target.value })}
                      className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                    />
                  </div>
                  {!customSectionsTableReady && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Catégorie mise en avant (Carrousel historique)
                      </label>
                      <select
                        value={homeDraft.category_showcase_id ?? ''}
                        onChange={(e) =>
                          setHomeDraft({
                            ...homeDraft,
                            category_showcase_id: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description Hero
                  </label>
                  <textarea
                    rows={3}
                    value={homeDraft.hero_description}
                    onChange={(e) =>
                      setHomeDraft({ ...homeDraft, hero_description: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>

                {/* Image de fond Hero — Mobile uniquement (< 768px) */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        Image de fond Hero — Mobile uniquement (&lt; 768px)
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Utilisée exclusivement sur mobile. Privilégiez une photo propre sans texte incrusté (JPG, PNG, WebP ou AVIF). N&apos;affecte ni la tablette ni le bureau.
                      </p>
                    </div>
                    {mobileHeroHasUnsavedChange ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-semibold whitespace-nowrap">
                        {draftMobileHeroUrl
                          ? 'Nouvelle image (non enregistrée)'
                          : 'Suppression en attente'}
                      </span>
                    ) : savedMobileHeroUrl ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#109E61] text-[10.5px] font-semibold whitespace-nowrap">
                        Image enregistrée
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-semibold whitespace-nowrap">
                        Image par défaut
                      </span>
                    )}
                  </div>

                  {!mobileHeroColumnReady && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 leading-relaxed">
                        <p className="font-bold">Migration SQL requise dans Supabase</p>
                        <p>
                          La colonne <code>mobile_hero_image_url</code> est absente de la table{' '}
                          <code>homepage_settings</code>. Exécutez{' '}
                          <code>supabase/migrations/008_mobile_hero_image.sql</code> dans
                          l&apos;éditeur SQL Supabase afin que l&apos;image mobile puisse être
                          enregistrée et affichée sur le site.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="relative w-28 h-36 rounded-xl border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                      {draftMobileHeroUrl ? (
                        <SafeImage
                          key={draftMobileHeroUrl}
                          src={draftMobileHeroUrl}
                          alt="Aperçu fond Hero mobile"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-center px-2 text-[10px] text-slate-400">
                          <ImagePlus className="w-5 h-5 mb-1 text-slate-300" />
                          <span>Image Supabase par défaut</span>
                        </div>
                      )}
                      {mobileHeroUploading && (
                        <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center gap-1.5 text-white">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span className="text-[10px] font-semibold">Import...</span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold transition-colors ${
                            mobileHeroUploading || homepageSaving || isPreviewLocked
                              ? 'opacity-60 cursor-not-allowed pointer-events-none'
                              : 'cursor-pointer'
                          }`}
                        >
                          {mobileHeroUploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {mobileHeroUploading
                              ? 'Téléversement...'
                              : draftMobileHeroUrl
                                ? 'Changer l’image'
                                : 'Importer une image'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            disabled={mobileHeroUploading || homepageSaving || isPreviewLocked}
                            className="sr-only"
                            onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setMobileHeroUploading(true);
                              const hadImage = Boolean(draftMobileHeroUrl);
                              try {
                                const url = await uploadSingleImage(file, 'large');
                                if (!url) return;
                                setHomeDraft((prev) => ({ ...prev, mobile_hero_image_url: url }));
                                showToast(
                                  hadImage
                                    ? 'Nouvelle image importée — cliquez sur « Enregistrer la page d’accueil » pour l’appliquer.'
                                    : 'Image importée — cliquez sur « Enregistrer la page d’accueil » pour l’appliquer.'
                                );
                              } finally {
                                setMobileHeroUploading(false);
                              }
                            }}
                          />
                        </label>
                        {draftMobileHeroUrl && (
                          <button
                            type="button"
                            disabled={mobileHeroUploading || homepageSaving || isPreviewLocked}
                            onClick={() => {
                              setHomeDraft((prev) => ({ ...prev, mobile_hero_image_url: '' }));
                              showToast(
                                'Image retirée du brouillon — cliquez sur « Enregistrer la page d’accueil » pour revenir à l’image par défaut.'
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>
                      {mobileHeroHasUnsavedChange && (
                        <p className="text-[11px] text-amber-700 font-medium">
                          Modification non enregistrée. Cliquez sur « Enregistrer la page d&apos;accueil » ci-dessous pour publier.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTIONS PERSONNALISÉES DE VOYAGES */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-4 md:space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Layers className="w-5 h-5 text-[#2C6289]" />
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Sections personnalisées de voyages
                      </h2>
                    </div>
                    <p className="text-xs text-slate-500">
                      Créez autant de sections que souhaité, nommez-les librement, associez vos voyages et réorganisez leur ordre d&apos;affichage sous la section dorée permanente{' '}
                      <strong className="text-amber-700">« Voyages à la une »</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!customSectionsTableReady}
                    onClick={() => {
                      setEditingCustomSection(null);
                      setCustomSectionInitialTab('info');
                      setCustomSectionModalOpen(true);
                    }}
                    className="w-full md:w-auto min-h-[44px] md:min-h-0 justify-center px-4 py-2.5 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] disabled:opacity-50 text-white text-sm md:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nouvelle section</span>
                  </button>
                </div>

                {/* Bandeau rappel section permanente dorée */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FAF6EE] border border-amber-200/80">
                  <div className="flex items-center gap-2.5">
                    <Star className="w-4 h-4 text-amber-600 shrink-0" />
                    <div className="text-xs text-slate-700">
                      <span className="font-bold text-amber-800">Voyages à la une</span> — section dorée permanente en 1<sup>re</sup> position après le Hero. Alimentée par les voyages marqués « À la une » dans l&apos;onglet Voyages.
                    </div>
                  </div>
                  <span className="self-start sm:self-auto text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                    Permanente · Position #1
                  </span>
                </div>

                {!customSectionsTableReady && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                    <p className="font-bold">Migration SQL requise dans Supabase</p>
                    <p>
                      Les tables <code>custom_homepage_sections</code> et{' '}
                      <code>custom_homepage_section_trips</code> ne sont pas encore présentes dans votre base Supabase. Exécutez la migration{' '}
                      <code>supabase/migrations/004_custom_homepage_sections.sql</code> dans l&apos;éditeur SQL Supabase pour activer cette gestion.
                    </p>
                  </div>
                )}

                {customSectionsTableReady && (
                  <>
                    {customSections.length > 0 ? (
                      <div className="space-y-2.5">
                        {customSections.map((sec, idx) => {
                          const persistOrder = async (nextList: CustomHomepageSection[]) => {
                            const prevList = customSections;
                            const normalized = nextList.map((item, i) => ({
                              ...item,
                              sort_order: i + 1,
                            }));
                            setCustomSections(normalized);
                            setReorderingSections(true);
                            const ok = await adminRequest('/api/admin/custom-sections/reorder', {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${adminToken}`,
                              },
                              body: JSON.stringify({
                                ordered_ids: normalized.map((item) => item.id),
                              }),
                            });
                            setReorderingSections(false);
                            if (!ok) {
                              setCustomSections(prevList);
                              return;
                            }
                            await onRefreshBootstrap();
                            showToast('Ordre des sections enregistré avec succès !');
                          };

                          const moveCustomSection = (dir: -1 | 1) => {
                            const target = idx + dir;
                            if (target < 0 || target >= customSections.length) return;
                            const next = [...customSections];
                            const [moved] = next.splice(idx, 1);
                            next.splice(target, 0, moved);
                            void persistOrder(next);
                          };

                          const isDragging = dragSectionId === sec.id;
                          const isDragOver = dragOverSectionId === sec.id && dragSectionId !== sec.id;

                          return (
                            <div
                              key={sec.id}
                              draggable={!reorderingSections}
                              onDragStart={(e) => {
                                setDragSectionId(sec.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', String(sec.id));
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (dragSectionId !== null && dragSectionId !== sec.id) {
                                  setDragOverSectionId(sec.id);
                                }
                              }}
                              onDragLeave={() => {
                                if (dragOverSectionId === sec.id) setDragOverSectionId(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const fromId = dragSectionId ?? Number(e.dataTransfer.getData('text/plain'));
                                setDragSectionId(null);
                                setDragOverSectionId(null);
                                if (!fromId || fromId === sec.id) return;
                                const fromIdx = customSections.findIndex((item) => item.id === fromId);
                                const toIdx = customSections.findIndex((item) => item.id === sec.id);
                                if (fromIdx < 0 || toIdx < 0) return;
                                const next = [...customSections];
                                const [moved] = next.splice(fromIdx, 1);
                                next.splice(toIdx, 0, moved);
                                void persistOrder(next);
                              }}
                              onDragEnd={() => {
                                setDragSectionId(null);
                                setDragOverSectionId(null);
                              }}
                              className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl border transition-all ${
                                isDragOver
                                  ? 'border-[#2C6289] bg-sky-50/70 ring-2 ring-[#2C6289]/20'
                                  : sec.is_active
                                  ? 'border-slate-200 bg-white'
                                  : 'border-slate-200 bg-slate-50/80 opacity-80'
                              } ${isDragging ? 'opacity-50' : ''}`}
                            >
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                <span
                                  className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 p-1 shrink-0"
                                  title="Glisser-déposer pour réorganiser"
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                                <span className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                                      {sec.title}
                                    </h3>
                                    <span
                                      className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-md ${
                                        sec.is_active
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                          : 'bg-slate-200/70 text-slate-600 border border-slate-300/70'
                                      }`}
                                    >
                                      {sec.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                      {sec.trip_ids.length} voyage{sec.trip_ids.length > 1 ? 's' : ''}
                                    </span>
                                    {sec.is_active && sec.trip_ids.length === 0 && (
                                      <span className="text-[10.5px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/70">
                                        Masquée car vide
                                      </span>
                                    )}
                                  </div>
                                  {sec.description && (
                                    <p className="text-xs text-slate-500 truncate mt-0.5 max-w-xl">
                                      {sec.description}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-0 md:pl-8 lg:pl-0">
                                <button
                                  type="button"
                                  disabled={idx === 0 || reorderingSections}
                                  onClick={() => moveCustomSection(-1)}
                                  className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center"
                                  title="Monter"
                                >
                                  <ArrowUp className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === customSections.length - 1 || reorderingSections}
                                  onClick={() => moveCustomSection(1)}
                                  className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center"
                                  title="Descendre"
                                >
                                  <ArrowDown className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await adminRequest(
                                      `/api/admin/custom-sections/${sec.id}/toggle`,
                                      {
                                        method: 'PATCH',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          Authorization: `Bearer ${adminToken}`,
                                        },
                                        body: JSON.stringify({ is_active: !sec.is_active }),
                                      }
                                    );
                                    if (!ok) return;
                                    await loadAdminData(adminToken);
                                    await onRefreshBootstrap();
                                    showToast(
                                      sec.is_active
                                        ? 'Section désactivée avec succès !'
                                        : 'Section activée avec succès !'
                                    );
                                  }}
                                  className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                                  title={sec.is_active ? 'Désactiver' : 'Activer'}
                                >
                                  {sec.is_active ? (
                                    <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                  ) : (
                                    <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCustomSection(sec);
                                    setCustomSectionInitialTab('info');
                                    setCustomSectionModalOpen(true);
                                  }}
                                  className="min-h-[40px] md:min-h-0 px-3 md:px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Modifier</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCustomSection(sec);
                                    setCustomSectionInitialTab('trips');
                                    setCustomSectionModalOpen(true);
                                  }}
                                  className="min-h-[40px] md:min-h-0 px-3 md:px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#2C6289] inline-flex items-center gap-1"
                                >
                                  <Compass className="w-3.5 h-3.5" />
                                  <span>Gérer les voyages</span>
                                </button>

                                {confirmDeleteSectionId === sec.id ? (
                                  <div className="inline-flex items-center gap-1.5 md:gap-1 md:ml-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1 min-h-[40px] md:min-h-0">
                                    <span className="text-[11px] font-semibold text-red-700 mr-1">
                                      Supprimer ?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await adminRequest(
                                          `/api/admin/custom-sections/${sec.id}`,
                                          {
                                            method: 'DELETE',
                                            headers: { Authorization: `Bearer ${adminToken}` },
                                          }
                                        );
                                        setConfirmDeleteSectionId(null);
                                        if (!ok) return;
                                        await loadAdminData(adminToken);
                                        await onRefreshBootstrap();
                                        showToast('Section supprimée avec succès !');
                                      }}
                                      className="min-h-[32px] md:min-h-0 px-2.5 md:px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
                                    >
                                      Oui
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSectionId(null)}
                                      className="min-h-[32px] md:min-h-0 px-2.5 md:px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold"
                                    >
                                      Non
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSectionId(sec.id)}
                                    className="min-h-[40px] md:min-h-0 px-3 md:px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-600 inline-flex items-center gap-1"
                                    title="Supprimer cette section (ne supprime jamais les voyages)"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Supprimer</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
                        <Layers className="w-7 h-7 text-slate-400 mx-auto" />
                        <p className="text-sm font-semibold text-slate-700">
                          Aucune section personnalisée configurée
                        </p>
                        <p className="text-xs text-slate-500">
                          La page d&apos;accueil continue d&apos;afficher normalement « Voyages à la une » et vos blocs éditoriaux.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-3">
                <h2 className="font-display font-bold text-base text-slate-900">
                  Visibilité et ordre des blocs éditoriaux
                </h2>
                <div className="space-y-2">
                  {[...sectionsDraft]
                    .filter((sec) => {
                      if (customSectionsTableReady) {
                        return !['weekly', 'category_showcase', 'special_offers'].includes(
                          sec.section_key
                        );
                      }
                      return true;
                    })
                    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
                    .map((sec, idx, arr) => {
                      const isLocked = sec.section_key === 'hero' || sec.section_key === 'featured';
                      const moveSection = (dir: -1 | 1) => {
                        const targetIdx = idx + dir;
                        if (targetIdx < 0 || targetIdx >= arr.length) return;
                        const reordered = [...arr];
                        const [moved] = reordered.splice(idx, 1);
                        reordered.splice(targetIdx, 0, moved);
                        const orderMap = new Map<number, number>();
                        reordered.forEach((item, i) => orderMap.set(item.id, i + 1));
                        setSectionsDraft(
                          sectionsDraft.map((item) =>
                            orderMap.has(item.id)
                              ? { ...item, sort_order: orderMap.get(item.id)! }
                              : item
                          )
                        );
                      };
                      return (
                        <div
                          key={sec.id}
                          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                            sec.section_key === 'featured'
                              ? 'border-amber-200 bg-[#FAF6EE]'
                              : 'border-slate-200 bg-slate-50/40'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isLocked ? true : sec.is_visible}
                              disabled={isLocked}
                              onChange={(e) =>
                                setSectionsDraft(
                                  sectionsDraft.map((s) =>
                                    s.id === sec.id ? { ...s, is_visible: e.target.checked } : s
                                  )
                                )
                              }
                            />
                            <span className="text-sm font-medium text-slate-800">{sec.label}</span>
                            {sec.section_key === 'featured' && (
                              <span className="text-[10.5px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                                Permanente (1re position)
                              </span>
                            )}
                            {sec.section_key === 'hero' && (
                              <span className="text-[10.5px] font-semibold text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded-md">
                                Permanente
                              </span>
                            )}
                          </div>
                          {!isLocked && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveSection(-1)}
                                className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => moveSection(1)}
                                className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>

                <button
                  type="button"
                  disabled={homepageSaving || mobileHeroUploading || isPreviewLocked}
                  onClick={async () => {
                    if (isPreviewLocked) {
                      showToast(
                        'Mode lecture seule : aucune modification possible dans cet aperçu.',
                        'error'
                      );
                      return;
                    }
                    const prevUrl = savedMobileHeroUrl;
                    const nextUrl = draftMobileHeroUrl;
                    if (nextUrl && nextUrl !== prevUrl && !mobileHeroColumnReady) {
                      showToast(
                        "Impossible d'enregistrer l'image Hero mobile : la colonne mobile_hero_image_url est absente de Supabase.",
                        'error',
                        "Exécutez supabase/migrations/008_mobile_hero_image.sql dans l'éditeur SQL Supabase."
                      );
                      return;
                    }
                    setHomepageSaving(true);
                    try {
                      const res = await fetch('/api/admin/homepage', {
                        method: 'PUT',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${adminToken}`,
                        },
                        body: JSON.stringify({
                          settings: (() => {
                            const {
                              hero_title_line1: _l1,
                              hero_title_highlight: _lh,
                              hero_title_line2: _l2,
                              ...rest
                            } = homeDraft;
                            void _l1;
                            void _lh;
                            void _l2;
                            return rest;
                          })(),
                          sections: sectionsDraft,
                        }),
                      });
                      if (res.status === 401) {
                        await clearExpiredSession();
                        showToast('Session expirée. Veuillez vous reconnecter.', 'error');
                        return;
                      }
                      let data: {
                        ok?: boolean;
                        error?: string;
                        detail?: string;
                        mobile_hero_image_url?: string;
                      } = {};
                      try {
                        data = await res.json();
                      } catch {
                        // Ignore parse error
                      }
                      if (!res.ok || !data.ok) {
                        showToast(
                          data.error ||
                            "Une erreur est survenue lors de l'enregistrement de la page d'accueil.",
                          'error',
                          data.detail
                        );
                        return;
                      }
                      await onRefreshBootstrap();
                      if (nextUrl !== prevUrl) {
                        showToast(
                          nextUrl
                            ? 'Image de fond mobile remplacée avec succès !'
                            : 'Image de fond mobile supprimée — image par défaut rétablie !'
                        );
                      } else {
                        showToast('Modifications enregistrées avec succès !');
                      }
                    } catch {
                      showToast(
                        "Erreur réseau lors de l'enregistrement de la page d'accueil.",
                        'error'
                      );
                    } finally {
                      setHomepageSaving(false);
                    }
                  }}
                  className="w-full md:w-auto min-h-[46px] md:min-h-0 justify-center px-5 py-2.5 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {homepageSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {homepageSaving
                      ? 'Enregistrement...'
                      : "Enregistrer la page d'accueil"}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 5. RÉSERVATIONS */}
          {activeSection === 'bookings' && (
            <div className="space-y-4">
              {isPreviewLocked ? (
                <div className="bg-white rounded-2xl border border-amber-200/90 p-8 text-center space-y-3">
                  <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                    <Lock className="w-5 h-5 text-amber-700" />
                  </div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Réservations clients protégées (RLS)
                  </h2>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                    Vos réservations Supabase ne sont pas supprimées : elles contiennent des données
                    personnelles privées (nom, téléphone, e-mail) bloquées en lecture publique par
                    les règles de sécurité Supabase (RLS). Connectez-vous sur le Dashboard de
                    production pour les consulter, modifier leur statut et répondre sur WhatsApp.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-nowrap overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:flex-wrap gap-2">
                {[
                  { key: '', label: 'Toutes' },
                  { key: 'nouvelle', label: 'Nouvelles' },
                  { key: 'en_cours', label: 'En cours' },
                  { key: 'confirmee', label: 'Confirmées' },
                  { key: 'refusee', label: 'Refusées' },
                  { key: 'annulee', label: 'Annulées' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setBookingFilter(f.key)}
                    className={`min-h-[40px] md:min-h-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      bookingFilter === f.key
                        ? 'bg-[#2C6289] text-white border-[#2C6289]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {bookings
                  .filter((b) => !bookingFilter || b.status === bookingFilter)
                  .map((b) => {
                    const waReply = buildWhatsAppUrl(
                      b.customer_phone,
                      `Bonjour ${b.customer_name}, suite à votre demande pour « ${b.trip_title_snapshot} » chez ${bootstrap.siteSettings.agency_name}...`
                    );
                    return (
                      <div
                        key={b.id}
                        className="p-4 md:p-5 rounded-2xl bg-white border border-slate-200 space-y-3"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-display font-bold text-base text-slate-900">
                                {b.customer_name}
                              </span>
                              <a
                                href={`tel:${b.customer_phone.replace(/\s+/g, '')}`}
                                className="text-xs font-semibold text-[#2C6289] tabular-nums"
                              >
                                {b.customer_phone}
                              </a>
                              {b.customer_email && (
                                <span className="text-xs text-slate-400 break-all">{b.customer_email}</span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              <span className="font-semibold">{b.trip_title_snapshot}</span>
                              {b.package_name_snapshot && ` — ${b.package_name_snapshot}`}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                              Départ : {b.departure_label || 'Non précisé'} · {b.participants_count} pers. · Tarif de référence : {formatMad(b.reference_price_snapshot)} MAD
                            </p>
                            {b.customer_notes && (
                              <p className="mt-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                                {b.customer_notes}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
                            <select
                              value={b.status}
                              onChange={async (e) => {
                                const noteValue = internalNotesDraft[b.id] ?? b.internal_notes ?? '';
                                const ok = await adminRequest(`/api/admin/bookings/${b.id}`, {
                                  method: 'PATCH',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${adminToken}`,
                                  },
                                  body: JSON.stringify({
                                    status: e.target.value,
                                    internal_notes: noteValue,
                                  }),
                                });
                                if (!ok) return;
                                await loadAdminData(adminToken);
                                showToast('Statut de réservation mis à jour avec succès !');
                              }}
                              className={`flex-1 md:flex-none min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg border text-base md:text-xs font-semibold ${statusBadgeClass(
                                b.status
                              )}`}
                            >
                              {Object.entries(FR_LOCALE.bookingStatuses).map(([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ))}
                            </select>

                            {waReply && (
                              <a
                                href={waReply}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg bg-[#109E61] text-white flex items-center justify-center shrink-0"
                                title="Contacter sur WhatsApp"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await adminRequest(`/api/admin/bookings/${b.id}`, {
                                  method: 'DELETE',
                                  headers: { Authorization: `Bearer ${adminToken}` },
                                });
                                if (!ok) return;
                                await loadAdminData(adminToken);
                                showToast('Réservation supprimée avec succès !');
                              }}
                              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg text-red-500 hover:bg-red-50 flex items-center justify-center shrink-0"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row gap-2 md:items-end">
                          <div className="flex-1">
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Note interne (visible uniquement par l&apos;équipe)
                            </label>
                            <textarea
                              rows={2}
                              value={internalNotesDraft[b.id] ?? b.internal_notes ?? ''}
                              onChange={(e) =>
                                setInternalNotesDraft((prev) => ({
                                  ...prev,
                                  [b.id]: e.target.value,
                                }))
                              }
                              placeholder="Ex. Client rappelé, acompte en attente..."
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 md:py-1.5 text-base md:text-xs focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const noteValue = internalNotesDraft[b.id] ?? b.internal_notes ?? '';
                              const ok = await adminRequest(`/api/admin/bookings/${b.id}`, {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${adminToken}`,
                                },
                                body: JSON.stringify({
                                  status: b.status,
                                  internal_notes: noteValue,
                                }),
                              });
                              if (!ok) return;
                              await loadAdminData(adminToken);
                              showToast('Note interne enregistrée avec succès !');
                            }}
                            className="w-full md:w-auto min-h-[44px] md:min-h-0 px-3.5 py-2 rounded-lg bg-[#EDF3F7] text-[#2C6289] hover:bg-[#D2DDE6] text-xs font-semibold whitespace-nowrap"
                          >
                            Enregistrer la note
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
                </>
              )}
            </div>
          )}

          {/* 6. TÉMOIGNAGES */}
          {activeSection === 'testimonials' && (
            <div className="space-y-6">
              {!testimonialPhotoColumnReady && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <p className="font-bold">Migration SQL requise dans Supabase</p>
                    <p>
                      La colonne <code>photo_url</code> est absente de la table{' '}
                      <code>testimonials</code>. Exécutez{' '}
                      <code>supabase/migrations/010_testimonial_photo.sql</code> dans
                      l&apos;éditeur SQL Supabase afin que les photos de profil des clients
                      puissent être enregistrées et affichées sur le site.
                    </p>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Ajouter un avis client
                </h2>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="relative shrink-0">
                    <TestimonialAvatar
                      name={newTestAuthor}
                      photoUrl={newTestPhotoUrl}
                      colorSeed={testimonials.length}
                      sizeClass="w-14 h-14"
                      textClass="text-sm"
                    />
                    {newTestPhotoUploading && (
                      <div className="absolute inset-0 rounded-full bg-slate-900/55 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800">
                      Photo du client (optionnelle)
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                          isPreviewLocked || newTestPhotoUploading
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer'
                        }`}
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>
                          {newTestPhotoUploading
                            ? 'Téléversement...'
                            : newTestPhotoUrl
                              ? 'Remplacer la photo'
                              : 'Importer une photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={isPreviewLocked || newTestPhotoUploading}
                          onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setNewTestPhotoUploading(true);
                            try {
                              const url = await handleTestimonialPhotoUpload(file);
                              if (url) {
                                setNewTestPhotoUrl(url);
                                showToast('Photo du client importée — cliquez sur Ajouter l\'avis pour enregistrer.');
                              }
                            } finally {
                              setNewTestPhotoUploading(false);
                            }
                          }}
                        />
                      </label>
                      {newTestPhotoUrl && (
                        <button
                          type="button"
                          disabled={isPreviewLocked || newTestPhotoUploading}
                          onClick={() => setNewTestPhotoUrl('')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Supprimer</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Formats acceptés : JPG, PNG, WebP. Sans photo, les initiales du client
                      sont affichées automatiquement.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Nom du client *"
                    value={newTestAuthor}
                    onChange={(e) => setNewTestAuthor(e.target.value)}
                    disabled={isPreviewLocked}
                    className="min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    placeholder="Ville"
                    value={newTestCity}
                    onChange={(e) => setNewTestCity(e.target.value)}
                    disabled={isPreviewLocked}
                    className="min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    placeholder="Voyage effectué"
                    value={newTestTrip}
                    onChange={(e) => setNewTestTrip(e.target.value)}
                    disabled={isPreviewLocked}
                    className="min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm disabled:bg-slate-50"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Commentaire du voyageur *"
                  value={newTestComment}
                  onChange={(e) => setNewTestComment(e.target.value)}
                  disabled={isPreviewLocked}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm disabled:bg-slate-50"
                />
                <button
                  type="button"
                  disabled={isPreviewLocked || newTestPhotoUploading || newTestSaving}
                  onClick={async () => {
                    if (!newTestAuthor.trim() || !newTestComment.trim()) {
                      showToast('Veuillez saisir le nom du client et le commentaire.', 'error');
                      return;
                    }
                    if (newTestPhotoUrl && !testimonialPhotoColumnReady) {
                      showToast(
                        "La colonne photo_url n'existe pas encore dans Supabase.",
                        'error',
                        "Exécutez supabase/migrations/010_testimonial_photo.sql dans l'éditeur SQL Supabase."
                      );
                      return;
                    }
                    setNewTestSaving(true);
                    try {
                      const ok = await adminRequest('/api/admin/testimonials', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${adminToken}`,
                        },
                        body: JSON.stringify({
                          author_name: newTestAuthor,
                          author_city: newTestCity,
                          trip_title: newTestTrip,
                          comment: newTestComment,
                          photo_url: newTestPhotoUrl,
                          rating: 5,
                          is_published: true,
                        }),
                      });
                      if (!ok) return;
                      setNewTestAuthor('');
                      setNewTestCity('');
                      setNewTestTrip('');
                      setNewTestComment('');
                      setNewTestPhotoUrl('');
                      await loadAdminData(adminToken);
                      await onRefreshBootstrap();
                      showToast('Avis client ajouté avec succès !');
                    } finally {
                      setNewTestSaving(false);
                    }
                  }}
                  className="w-full md:w-auto min-h-[44px] md:min-h-0 justify-center inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-sm md:text-xs font-semibold hover:bg-[#234f6e] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {newTestSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{newTestSaving ? 'Enregistrement...' : "Ajouter l'avis"}</span>
                </button>
              </div>

              <div className="space-y-3">
                {testimonials.map((t, idx) => {
                  const isEditing = editingTestId === t.id && editTestDraft !== null;
                  if (isEditing && editTestDraft) {
                    const prevPhotoUrl = (t.photo_url || '').trim();
                    const nextPhotoUrl = editTestDraft.photo_url.trim();
                    return (
                      <div
                        key={t.id}
                        className="p-4 sm:p-5 rounded-2xl bg-white border-2 border-[#2C6289]/30 shadow-xs space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-sm text-slate-900">
                            Modifier l&apos;avis de {t.author_name}
                          </h3>
                          <button
                            type="button"
                            disabled={editTestSaving || editTestPhotoUploading}
                            onClick={() => {
                              setEditingTestId(null);
                              setEditTestDraft(null);
                            }}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-50"
                          >
                            Annuler
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                          <div className="relative shrink-0">
                            <TestimonialAvatar
                              name={editTestDraft.author_name}
                              photoUrl={editTestDraft.photo_url}
                              colorSeed={idx}
                              sizeClass="w-14 h-14"
                              textClass="text-sm"
                            />
                            {editTestPhotoUploading && (
                              <div className="absolute inset-0 rounded-full bg-slate-900/55 flex items-center justify-center">
                                <Loader2 className="w-5 h-5 text-white animate-spin" />
                              </div>
                            )}
                          </div>
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800">
                              Photo du client (optionnelle)
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                                  isPreviewLocked || editTestPhotoUploading
                                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer'
                                }`}
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                                <span>
                                  {editTestPhotoUploading
                                    ? 'Téléversement...'
                                    : editTestDraft.photo_url
                                      ? 'Remplacer la photo'
                                      : 'Importer une photo'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="sr-only"
                                  disabled={isPreviewLocked || editTestPhotoUploading}
                                  onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    setEditTestPhotoUploading(true);
                                    try {
                                      const url = await handleTestimonialPhotoUpload(file);
                                      if (url) {
                                        setEditTestDraft((prev) =>
                                          prev ? { ...prev, photo_url: url } : prev
                                        );
                                        showToast(
                                          'Nouvelle photo prête — cliquez sur Enregistrer pour confirmer.'
                                        );
                                      }
                                    } finally {
                                      setEditTestPhotoUploading(false);
                                    }
                                  }}
                                />
                              </label>
                              {editTestDraft.photo_url && (
                                <button
                                  type="button"
                                  disabled={isPreviewLocked || editTestPhotoUploading}
                                  onClick={() =>
                                    setEditTestDraft((prev) =>
                                      prev ? { ...prev, photo_url: '' } : prev
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Supprimer</span>
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              JPG, PNG ou WebP. Supprimer la photo rétablit automatiquement les
                              initiales du client.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <input
                            type="text"
                            placeholder="Nom du client *"
                            value={editTestDraft.author_name}
                            onChange={(e) =>
                              setEditTestDraft((prev) =>
                                prev ? { ...prev, author_name: e.target.value } : prev
                              )
                            }
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          />
                          <input
                            type="text"
                            placeholder="Ville"
                            value={editTestDraft.author_city}
                            onChange={(e) =>
                              setEditTestDraft((prev) =>
                                prev ? { ...prev, author_city: e.target.value } : prev
                              )
                            }
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          />
                          <input
                            type="text"
                            placeholder="Voyage effectué"
                            value={editTestDraft.trip_title}
                            onChange={(e) =>
                              setEditTestDraft((prev) =>
                                prev ? { ...prev, trip_title: e.target.value } : prev
                              )
                            }
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          />
                          <select
                            value={editTestDraft.rating}
                            onChange={(e) =>
                              setEditTestDraft((prev) =>
                                prev ? { ...prev, rating: Number(e.target.value) } : prev
                              )
                            }
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} étoile{n > 1 ? 's' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={3}
                          placeholder="Commentaire du voyageur *"
                          value={editTestDraft.comment}
                          onChange={(e) =>
                            setEditTestDraft((prev) =>
                              prev ? { ...prev, comment: e.target.value } : prev
                            )
                          }
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isPreviewLocked || editTestPhotoUploading || editTestSaving}
                            onClick={async () => {
                              if (
                                !editTestDraft.author_name.trim() ||
                                !editTestDraft.comment.trim()
                              ) {
                                showToast(
                                  'Veuillez saisir le nom du client et le commentaire.',
                                  'error'
                                );
                                return;
                              }
                              if (
                                nextPhotoUrl &&
                                nextPhotoUrl !== prevPhotoUrl &&
                                !testimonialPhotoColumnReady
                              ) {
                                showToast(
                                  "La colonne photo_url n'existe pas encore dans Supabase.",
                                  'error',
                                  "Exécutez supabase/migrations/010_testimonial_photo.sql dans l'éditeur SQL Supabase."
                                );
                                return;
                              }
                              const onlyPhotoChanged =
                                nextPhotoUrl !== prevPhotoUrl &&
                                editTestDraft.author_name.trim() === t.author_name.trim() &&
                                editTestDraft.author_city.trim() === (t.author_city || '').trim() &&
                                editTestDraft.trip_title.trim() === (t.trip_title || '').trim() &&
                                editTestDraft.comment.trim() === t.comment.trim() &&
                                editTestDraft.rating === t.rating;

                              setEditTestSaving(true);
                              try {
                                const ok = await adminRequest(
                                  `/api/admin/testimonials/${t.id}`,
                                  {
                                    method: 'PUT',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      Authorization: `Bearer ${adminToken}`,
                                    },
                                    body: JSON.stringify({
                                      author_name: editTestDraft.author_name,
                                      author_city: editTestDraft.author_city,
                                      trip_title: editTestDraft.trip_title,
                                      rating: editTestDraft.rating,
                                      comment: editTestDraft.comment,
                                      photo_url: editTestDraft.photo_url,
                                      published_date: editTestDraft.published_date,
                                      is_verified: editTestDraft.is_verified,
                                      is_published: editTestDraft.is_published,
                                      sort_order: editTestDraft.sort_order,
                                    }),
                                  }
                                );
                                if (!ok) return;
                                setEditingTestId(null);
                                setEditTestDraft(null);
                                await loadAdminData(adminToken);
                                await onRefreshBootstrap();
                                if (onlyPhotoChanged) {
                                  showToast(
                                    nextPhotoUrl
                                      ? 'Photo du client mise à jour avec succès !'
                                      : 'Photo supprimée — initiales rétablies !'
                                  );
                                } else {
                                  showToast('Avis client modifié avec succès !');
                                }
                              } finally {
                                setEditTestSaving(false);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-xs font-semibold hover:bg-[#234f6e] disabled:opacity-50"
                          >
                            {editTestSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>{editTestSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={editTestSaving || editTestPhotoUploading}
                            onClick={() => {
                              setEditingTestId(null);
                              setEditTestDraft(null);
                            }}
                            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <TestimonialAvatar
                          name={t.author_name}
                          photoUrl={t.photo_url}
                          colorSeed={idx}
                          sizeClass="w-11 h-11"
                          textClass="text-[13px]"
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              {t.author_name}
                            </span>
                            {t.is_demo && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                                Démo
                              </span>
                            )}
                            <span className="inline-flex items-center text-amber-500 text-xs">
                              <Star className="w-3.5 h-3.5 fill-amber-400 mr-0.5" />
                              {t.rating}
                            </span>
                            <span className="text-xs text-slate-400">
                              {[t.author_city, t.trip_title].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">{t.comment}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          disabled={isPreviewLocked}
                          onClick={() => {
                            setEditingTestId(t.id);
                            setEditTestDraft({
                              author_name: t.author_name,
                              author_city: t.author_city || '',
                              trip_title: t.trip_title || '',
                              rating: t.rating || 5,
                              comment: t.comment,
                              photo_url: t.photo_url || '',
                              published_date: t.published_date,
                              is_verified: t.is_verified,
                              is_published: t.is_published,
                              sort_order: t.sort_order ?? 0,
                            });
                          }}
                          title="Modifier l'avis ou la photo"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifier</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPreviewLocked}
                          onClick={async () => {
                            const ok = await adminRequest(`/api/admin/testimonials/${t.id}`, {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${adminToken}`,
                              },
                              body: JSON.stringify({ ...t, is_published: !t.is_published }),
                            });
                            if (!ok) return;
                            await loadAdminData(adminToken);
                            await onRefreshBootstrap();
                            showToast(
                              t.is_published
                                ? 'Avis masqué avec succès !'
                                : 'Avis publié avec succès !'
                            );
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border disabled:opacity-50 ${
                            t.is_published
                              ? 'bg-emerald-50 text-[#109E61] border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {t.is_published ? 'Affiché' : 'Masqué'}
                        </button>
                        <button
                          type="button"
                          disabled={isPreviewLocked}
                          onClick={async () => {
                            const ok = await adminRequest(`/api/admin/testimonials/${t.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${adminToken}` },
                            });
                            if (!ok) return;
                            if (editingTestId === t.id) {
                              setEditingTestId(null);
                              setEditTestDraft(null);
                            }
                            await loadAdminData(adminToken);
                            await onRefreshBootstrap();
                            showToast('Avis supprimé avec succès !');
                          }}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. ÉQUIPE, FAQ & INSTAGRAM */}
          {activeSection === 'community' && (
            <div className="space-y-5 md:space-y-8">
              {/* Équipe */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#2C6289]" />
                      <span>Gestion de l&apos;équipe ({team.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Gérez les fiches complètes, photos de profil, descriptions popup, liens Instagram,
                      ordre d&apos;affichage et visibilité de chaque membre.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeamMember(null);
                      setTeamEditorOpen(true);
                    }}
                    className="w-full md:w-auto min-h-[44px] md:min-h-0 justify-center px-4 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm md:text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    <span>Ajouter un membre</span>
                  </button>
                </div>

                {team.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center space-y-2">
                    <Users className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700">Aucun membre enregistré</p>
                    <p className="text-xs text-slate-500">
                      Cliquez sur « Ajouter un membre » pour créer la première fiche de votre équipe.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {team.map((m, idx) => {
                      const igHref = getSafeExternalInstagramUrl(m.instagram_url);
                      return (
                        <div
                          key={m.id}
                          className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            m.is_active
                              ? 'border-slate-200 bg-white'
                              : 'border-slate-200/80 bg-slate-50/70 opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <TeamMemberAvatar
                              member={m}
                              sizeClass="w-12 h-12"
                              textClass="text-sm"
                              colorSeed={idx}
                            />
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-sm text-slate-900 truncate">
                                  {m.name}
                                </p>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 tabular-nums">
                                  #{m.sort_order}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    m.is_active
                                      ? 'bg-emerald-50 text-[#109E61]'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {m.is_active ? 'Actif' : 'Inactif'}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-[#2C6289] truncate">
                                {m.role}
                              </p>
                              <p className="text-xs text-slate-500 line-clamp-1">
                                {m.bio || 'Aucune description courte'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            {igHref && (
                              <a
                                href={igHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Voir le profil Instagram"
                                className="p-2 rounded-lg border border-pink-200 bg-white hover:bg-pink-50 text-pink-500 transition-colors"
                              >
                                <Instagram className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              title={m.is_active ? 'Masquer du site public' : 'Afficher sur le site public'}
                              onClick={async () => {
                                const ok = await adminRequest(`/api/admin/team/${m.id}`, {
                                  method: 'PUT',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${adminToken}`,
                                  },
                                  body: JSON.stringify({
                                    name: m.name,
                                    role: m.role,
                                    bio: m.bio,
                                    full_bio: m.full_bio || '',
                                    photo_url: m.photo_url || '',
                                    instagram_url: m.instagram_url || '',
                                    sort_order: m.sort_order ?? 0,
                                    is_active: !m.is_active,
                                  }),
                                });
                                if (!ok) return;
                                await loadAdminData(adminToken);
                                await onRefreshBootstrap();
                                showToast(
                                  m.is_active
                                    ? 'Membre masqué avec succès !'
                                    : 'Membre activé avec succès !'
                                );
                              }}
                              className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                            >
                              {m.is_active ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Modifier ce membre"
                              onClick={() => {
                                setEditingTeamMember(m);
                                setTeamEditorOpen(true);
                              }}
                              className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>
                            <button
                              type="button"
                              title="Supprimer ce membre"
                              onClick={async () => {
                                const ok = await adminRequest(`/api/admin/team/${m.id}`, {
                                  method: 'DELETE',
                                  headers: { Authorization: `Bearer ${adminToken}` },
                                });
                                if (!ok) return;
                                await loadAdminData(adminToken);
                                await onRefreshBootstrap();
                                showToast('Membre supprimé avec succès !');
                              }}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* FAQ */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#2C6289]" />
                  <span>Questions fréquentes (FAQ)</span>
                </h2>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    placeholder="Question *"
                    value={newFaqQ}
                    onChange={(e) => setNewFaqQ(e.target.value)}
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                  <textarea
                    rows={2}
                    placeholder="Réponse *"
                    value={newFaqA}
                    onChange={(e) => setNewFaqA(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newFaqQ.trim() || !newFaqA.trim()) {
                        showToast('Veuillez saisir la question et la réponse.', 'error');
                        return;
                      }
                      const ok = await adminRequest('/api/admin/faqs', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${adminToken}`,
                        },
                        body: JSON.stringify({
                          question: newFaqQ,
                          answer: newFaqA,
                          sort_order: faqs.length + 1,
                        }),
                      });
                      if (!ok) return;
                      setNewFaqQ('');
                      setNewFaqA('');
                      await loadAdminData(adminToken);
                      await onRefreshBootstrap();
                      showToast('Question ajoutée avec succès !');
                    }}
                    className="w-full md:w-auto min-h-[44px] md:min-h-0 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-sm md:text-xs font-semibold"
                  >
                    Ajouter une question
                  </button>
                </div>

                <div className="space-y-2">
                  {faqs.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm text-slate-900">{f.question}</p>
                          {f.is_demo && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                              Démo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{f.answer}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await adminRequest(`/api/admin/faqs/${f.id}`, {
                            method: 'DELETE',
                            headers: { Authorization: `Bearer ${adminToken}` },
                          });
                          if (!ok) return;
                          await loadAdminData(adminToken);
                          await onRefreshBootstrap();
                          showToast('Question supprimée avec succès !');
                        }}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Galerie Instagram */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-4 md:space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Instagram className="w-4 h-4 text-pink-600" />
                    <span>Galerie Instagram ({instagram.length})</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Associez chaque photo à sa publication Instagram spécifique. Sur le site
                    public, seules les images ayant un lien valide sont cliquables.
                  </p>
                </div>

                {/* Formulaire d'ajout */}
                {(() => {
                  const newIgUrlCheck = validateInstagramPostUrl(newIgPostUrl);
                  const newIgHasUrlError =
                    Boolean(newIgPostUrl.trim()) && !newIgUrlCheck.valid;
                  return (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                      <h3 className="text-xs font-bold text-slate-800">
                        Ajouter une photo Instagram
                      </h3>
                      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0 flex items-center justify-center">
                          {newIgImageUrl ? (
                            <SafeImage
                              src={newIgImageUrl}
                              alt={newIgCaption || 'Aperçu photo Instagram'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImagePlus className="w-6 h-6 text-slate-300" />
                          )}
                          {newIgUploading && (
                            <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
                              <Loader2 className="w-5 h-5 text-white animate-spin" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                isPreviewLocked || newIgUploading
                                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                  : 'bg-pink-600 text-white hover:bg-pink-700 cursor-pointer'
                              }`}
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                              <span>
                                {newIgUploading
                                  ? 'Téléversement...'
                                  : newIgImageUrl
                                    ? 'Remplacer la photo'
                                    : 'Importer une photo'}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif"
                                className="sr-only"
                                disabled={isPreviewLocked || newIgUploading}
                                onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setNewIgUploading(true);
                                  try {
                                    const url = await uploadSingleImage(file);
                                    if (url) {
                                      setNewIgImageUrl(url);
                                      showToast(
                                        'Photo importée — ajoutez le lien de la publication puis enregistrez.'
                                      );
                                    }
                                  } finally {
                                    setNewIgUploading(false);
                                  }
                                }}
                              />
                            </label>
                            {newIgImageUrl && (
                              <button
                                type="button"
                                disabled={isPreviewLocked || newIgUploading}
                                onClick={() => setNewIgImageUrl('')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Retirer</span>
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="block text-[11px] font-semibold text-slate-700">
                                Lien de la publication Instagram
                              </label>
                              <input
                                type="url"
                                value={newIgPostUrl}
                                disabled={isPreviewLocked}
                                onChange={(e) => setNewIgPostUrl(e.target.value)}
                                placeholder="https://www.instagram.com/p/..."
                                className={`w-full rounded-xl border px-3 py-2 text-xs bg-white disabled:bg-slate-100 ${
                                  newIgHasUrlError
                                    ? 'border-red-300 focus:outline-none focus:ring-2 focus:ring-red-200'
                                    : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200'
                                }`}
                              />
                              {newIgHasUrlError && (
                                <p className="text-[11px] text-red-600">
                                  {newIgUrlCheck.error}
                                </p>
                              )}
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[11px] font-semibold text-slate-700">
                                Légende (optionnelle)
                              </label>
                              <input
                                type="text"
                                value={newIgCaption}
                                disabled={isPreviewLocked}
                                onChange={(e) => setNewIgCaption(e.target.value)}
                                placeholder="Ex : Excursion à Merzouga"
                                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-200"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={
                              isPreviewLocked ||
                              newIgUploading ||
                              newIgSaving ||
                              !newIgImageUrl ||
                              newIgHasUrlError
                            }
                            onClick={async () => {
                              if (!newIgImageUrl) {
                                showToast("Veuillez d'abord importer une photo.", 'error');
                                return;
                              }
                              const check = validateInstagramPostUrl(newIgPostUrl);
                              if (!check.valid) {
                                showToast(
                                  check.error || 'Lien Instagram invalide.',
                                  'error',
                                  'Exemple : https://www.instagram.com/p/C9xyz123/'
                                );
                                return;
                              }
                              setNewIgSaving(true);
                              try {
                                const ok = await adminRequest('/api/admin/instagram', {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${adminToken}`,
                                  },
                                  body: JSON.stringify({
                                    image_url: newIgImageUrl,
                                    post_url: check.normalizedUrl,
                                    caption: newIgCaption.trim() || 'Souvenir SMART ORGA',
                                  }),
                                });
                                if (!ok) return;
                                setNewIgImageUrl('');
                                setNewIgPostUrl('');
                                setNewIgCaption('');
                                await loadAdminData(adminToken);
                                await onRefreshBootstrap();
                                showToast('Photo Instagram ajoutée avec succès !');
                              } finally {
                                setNewIgSaving(false);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-xs font-semibold hover:bg-[#234f6e] disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {newIgSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>
                              {newIgSaving ? 'Enregistrement...' : 'Ajouter à la galerie'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Panneau d'édition */}
                {editingIgId !== null &&
                  editIgDraft &&
                  (() => {
                    const editingItem = instagram.find((item) => item.id === editingIgId);
                    const editUrlCheck = validateInstagramPostUrl(editIgDraft.post_url);
                    const editHasUrlError =
                      Boolean(editIgDraft.post_url.trim()) && !editUrlCheck.valid;
                    return (
                      <div className="p-4 rounded-xl bg-white border-2 border-pink-300 shadow-xs space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-slate-900">
                            Modifier la photo Instagram
                            {editingItem?.caption ? ` — ${editingItem.caption}` : ''}
                          </h3>
                          <button
                            type="button"
                            disabled={editIgSaving || editIgUploading}
                            onClick={() => {
                              setEditingIgId(null);
                              setEditIgDraft(null);
                            }}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-50"
                          >
                            Annuler
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                          <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <SafeImage
                              src={editIgDraft.image_url}
                              alt={editIgDraft.caption || 'Photo Instagram'}
                              className="w-full h-full object-cover"
                            />
                            {editIgUploading && (
                              <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
                                <Loader2 className="w-5 h-5 text-white animate-spin" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                                  isPreviewLocked || editIgUploading
                                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer'
                                }`}
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                                <span>
                                  {editIgUploading
                                    ? 'Téléversement...'
                                    : 'Remplacer la photo'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/avif"
                                  className="sr-only"
                                  disabled={isPreviewLocked || editIgUploading}
                                  onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    setEditIgUploading(true);
                                    try {
                                      const url = await uploadSingleImage(file);
                                      if (url) {
                                        setEditIgDraft((prev) =>
                                          prev ? { ...prev, image_url: url } : prev
                                        );
                                        showToast(
                                          'Nouvelle photo prête — cliquez sur Enregistrer.'
                                        );
                                      }
                                    } finally {
                                      setEditIgUploading(false);
                                    }
                                  }}
                                />
                              </label>
                              {editIgDraft.post_url && !editHasUrlError && (
                                <a
                                  href={editUrlCheck.normalizedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-pink-200 bg-pink-50 text-pink-700 text-xs font-semibold hover:bg-pink-100"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Tester le lien</span>
                                </a>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-700">
                                  Lien de la publication Instagram
                                </label>
                                <input
                                  type="url"
                                  value={editIgDraft.post_url}
                                  disabled={isPreviewLocked}
                                  onChange={(e) =>
                                    setEditIgDraft((prev) =>
                                      prev ? { ...prev, post_url: e.target.value } : prev
                                    )
                                  }
                                  placeholder="https://www.instagram.com/p/..."
                                  className={`w-full rounded-xl border px-3 py-2 text-xs bg-white disabled:bg-slate-100 ${
                                    editHasUrlError
                                      ? 'border-red-300 focus:outline-none focus:ring-2 focus:ring-red-200'
                                      : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200'
                                  }`}
                                />
                                {editHasUrlError && (
                                  <p className="text-[11px] text-red-600">
                                    {editUrlCheck.error}
                                  </p>
                                )}
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-700">
                                  Légende
                                </label>
                                <input
                                  type="text"
                                  value={editIgDraft.caption}
                                  disabled={isPreviewLocked}
                                  onChange={(e) =>
                                    setEditIgDraft((prev) =>
                                      prev ? { ...prev, caption: e.target.value } : prev
                                    )
                                  }
                                  placeholder="Ex : Excursion à Merzouga"
                                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-200"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  isPreviewLocked ||
                                  editIgUploading ||
                                  editIgSaving ||
                                  editHasUrlError
                                }
                                onClick={async () => {
                                  const check = validateInstagramPostUrl(editIgDraft.post_url);
                                  if (!check.valid) {
                                    showToast(
                                      check.error || 'Lien Instagram invalide.',
                                      'error',
                                      'Exemple : https://www.instagram.com/p/C9xyz123/'
                                    );
                                    return;
                                  }
                                  setEditIgSaving(true);
                                  try {
                                    const ok = await adminRequest(
                                      `/api/admin/instagram/${editingIgId}`,
                                      {
                                        method: 'PUT',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          Authorization: `Bearer ${adminToken}`,
                                        },
                                        body: JSON.stringify({
                                          image_url: editIgDraft.image_url,
                                          post_url: check.normalizedUrl,
                                          caption: editIgDraft.caption,
                                          sort_order: editIgDraft.sort_order,
                                          is_published: editIgDraft.is_published,
                                        }),
                                      }
                                    );
                                    if (!ok) return;
                                    setEditingIgId(null);
                                    setEditIgDraft(null);
                                    await loadAdminData(adminToken);
                                    await onRefreshBootstrap();
                                    showToast('Publication Instagram mise à jour avec succès !');
                                  } finally {
                                    setEditIgSaving(false);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2C6289] text-white text-xs font-semibold hover:bg-[#234f6e] disabled:opacity-50"
                              >
                                {editIgSaving && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                <span>
                                  {editIgSaving ? 'Enregistrement...' : 'Enregistrer'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={editIgSaving || editIgUploading}
                                onClick={() => {
                                  setEditingIgId(null);
                                  setEditIgDraft(null);
                                }}
                                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                {/* Grille des photos existantes */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {instagram.map((p) => {
                    const safePostUrl = getSafeInstagramPostUrl(p.post_url);
                    const isSelected = editingIgId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`space-y-1.5 rounded-xl transition ${
                          isSelected ? 'ring-2 ring-pink-400 p-1 -m-1 bg-pink-50/40' : ''
                        }`}
                      >
                        <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-100 group">
                          <SafeImage
                            src={p.image_url}
                            alt={p.caption || 'Photo Instagram'}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isPreviewLocked}
                              title="Modifier la photo ou son lien Instagram"
                              onClick={() => {
                                setEditingIgId(p.id);
                                setEditIgDraft({
                                  image_url: p.image_url,
                                  post_url: p.post_url || '',
                                  caption: p.caption || '',
                                  sort_order: p.sort_order ?? 0,
                                  is_published: p.is_published,
                                });
                              }}
                              className="p-1.5 rounded-full bg-white/95 text-slate-700 hover:bg-white shadow-xs disabled:opacity-50"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isPreviewLocked}
                              title="Supprimer cette photo"
                              onClick={async () => {
                                const ok = await adminRequest(
                                  `/api/admin/instagram/${p.id}`,
                                  {
                                    method: 'DELETE',
                                    headers: { Authorization: `Bearer ${adminToken}` },
                                  }
                                );
                                if (!ok) return;
                                if (editingIgId === p.id) {
                                  setEditingIgId(null);
                                  setEditIgDraft(null);
                                }
                                await loadAdminData(adminToken);
                                await onRefreshBootstrap();
                                showToast('Photo Instagram supprimée avec succès !');
                              }}
                              className="p-1.5 rounded-full bg-red-600 text-white opacity-95 hover:bg-red-700 shadow-xs disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          {safePostUrl && (
                            <a
                              href={safePostUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Ouvrir la publication Instagram"
                              className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[10px] font-semibold backdrop-blur-xs hover:bg-emerald-700"
                            >
                              <Link2 className="w-2.5 h-2.5" />
                              <span>Liée</span>
                            </a>
                          )}
                          {!safePostUrl && (
                            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-white/90 text-[10px] font-medium backdrop-blur-xs">
                              <span>Sans lien</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 truncate px-0.5">
                          {p.caption || 'Sans légende'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 8. PARAMÈTRES DU SITE */}
          {activeSection === 'settings' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 space-y-5">
              <h2 className="font-display font-bold text-base text-slate-900">
                Informations générales & Logo SMART ORGA
              </h2>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-28 h-28 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-2.5 shrink-0">
                  <BrandLogo
                    src={siteDraft.logo_url}
                    alt={siteDraft.agency_name || 'Smart Orga'}
                    heightClassName="h-[88px]"
                    customImgClassName="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer min-h-[44px] md:min-h-0 px-3.5 py-2 rounded-xl bg-[#2C6289] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4" />
                    <span>Téléverser le logo officiel</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="sr-only"
                      onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const url = await uploadSingleImage(file);
                        if (url) {
                          setSiteDraft({ ...siteDraft, logo_url: url });
                          showToast('Logo importé — pensez à enregistrer les paramètres.');
                        }
                      }}
                    />
                  </label>
                  {siteDraft.logo_url && (
                    <button
                      type="button"
                      onClick={() => setSiteDraft({ ...siteDraft, logo_url: '' })}
                      className="min-h-[44px] md:min-h-0 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                    >
                      Retirer le logo
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nom de l&apos;agence
                  </label>
                  <input
                    type="text"
                    value={siteDraft.agency_name}
                    onChange={(e) => setSiteDraft({ ...siteDraft, agency_name: e.target.value })}
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp principal (bouton flottant &amp; contact général)
                  </label>
                  <input
                    type="text"
                    value={siteDraft.whatsapp}
                    onChange={(e) => setSiteDraft({ ...siteDraft, whatsapp: e.target.value })}
                    placeholder="+212 690 060 366"
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Téléphone &amp; WhatsApp réservations / séjours
                  </label>
                  <input
                    type="text"
                    value={siteDraft.phone}
                    onChange={(e) => setSiteDraft({ ...siteDraft, phone: e.target.value })}
                    placeholder="+212 663 400 968"
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Adresse e-mail officielle
                  </label>
                  <input
                    type="email"
                    value={siteDraft.email}
                    onChange={(e) => setSiteDraft({ ...siteDraft, email: e.target.value })}
                    placeholder="smartorga.travel@gmail.com"
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Adresse physique
                  </label>
                  <input
                    type="text"
                    value={siteDraft.address}
                    onChange={(e) => setSiteDraft({ ...siteDraft, address: e.target.value })}
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Compte Instagram (url & identifiant)
                  </label>
                  <div className="flex flex-col md:flex-row gap-2">
                    <input
                      type="text"
                      value={siteDraft.instagram_handle}
                      onChange={(e) =>
                        setSiteDraft({ ...siteDraft, instagram_handle: e.target.value })
                      }
                      placeholder="@smart_orga"
                      className="w-full md:w-36 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                    />
                    <input
                      type="url"
                      value={siteDraft.instagram_url}
                      onChange={(e) => setSiteDraft({ ...siteDraft, instagram_url: e.target.value })}
                      placeholder="https://instagram.com/..."
                      className="w-full md:flex-1 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Barre supérieure — Départs
                  </label>
                  <input
                    type="text"
                    value={siteDraft.top_bar_departures}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, top_bar_departures: e.target.value })
                    }
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Barre supérieure — Destinations
                  </label>
                  <input
                    type="text"
                    value={siteDraft.top_bar_destinations}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, top_bar_destinations: e.target.value })
                    }
                    className="w-full min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Présentation dans le pied de page
                </label>
                <textarea
                  rows={2}
                  value={siteDraft.footer_description}
                  onChange={(e) =>
                    setSiteDraft({ ...siteDraft, footer_description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Conditions générales
                  </label>
                  <textarea
                    rows={3}
                    value={siteDraft.terms_content}
                    onChange={(e) => setSiteDraft({ ...siteDraft, terms_content: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Politique de confidentialité
                  </label>
                  <textarea
                    rows={3}
                    value={siteDraft.privacy_content}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, privacy_content: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Politique d&apos;annulation générale
                  </label>
                  <textarea
                    rows={3}
                    value={siteDraft.cancellation_general_content}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, cancellation_general_content: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base md:text-xs"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isPreviewLocked}
                onClick={async () => {
                  const ok = await adminRequest('/api/admin/settings', {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${adminToken}`,
                    },
                    body: JSON.stringify(siteDraft),
                  });
                  if (!ok) return;
                  await onRefreshBootstrap();
                  showToast('Paramètres enregistrés avec succès !');
                }}
                className="w-full md:w-auto min-h-[46px] md:min-h-0 px-5 py-2.5 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPreviewLocked ? 'Lecture seule (enregistrement désactivé)' : 'Enregistrer les paramètres'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Barre de navigation inférieure mobile + menu secondaire (< 768px uniquement) */}
      <AdminMobileBottomNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        newBookingsCount={kpis.newBookings}
        isPreviewLocked={isPreviewLocked}
        adminEmail={adminEmail}
        onCreateTrip={handleOpenCreateTrip}
        onNavigateHome={() => onNavigate('/')}
        onLogout={handleLogout}
      />

      <AdminErrorBoundary
        title="Erreur lors de l'édition du voyage"
        description="Une erreur est survenue pendant la manipulation du formulaire ou d'une image. Vos données enregistrées sont intactes."
        onClose={() => setTripEditorOpen(false)}
      >
        <TripEditorModal
          isOpen={!isPreviewLocked && tripEditorOpen}
          tripId={editingTripId}
          categories={categories}
          adminToken={adminToken}
          onClose={() => setTripEditorOpen(false)}
          onSaved={async (created) => {
            await loadAdminData(adminToken);
            await onRefreshBootstrap();
            showToast(
              created
                ? 'Voyage créé avec succès !'
                : 'Modifications enregistrées avec succès !'
            );
          }}
          onNotify={showToast}
        />
      </AdminErrorBoundary>

      <CustomSectionModal
        isOpen={!isPreviewLocked && customSectionModalOpen}
        section={editingCustomSection}
        initialTab={customSectionInitialTab}
        allTrips={trips}
        adminToken={adminToken}
        onClose={() => setCustomSectionModalOpen(false)}
        onSaved={async (message) => {
          await loadAdminData(adminToken);
          await onRefreshBootstrap();
          showToast(message);
        }}
        onError={(message) => showToast(message, 'error')}
        onUnauthorized={clearExpiredSession}
      />

      <TeamMemberEditorModal
        isOpen={!isPreviewLocked && teamEditorOpen}
        member={editingTeamMember}
        defaultSortOrder={team.length + 1}
        onClose={() => setTeamEditorOpen(false)}
        onUploadPhoto={uploadSingleImage}
        onNotify={showToast}
        onSave={async (payload: TeamMemberFormPayload, memberId: number | null) => {
          if (isPreviewLocked) {
            showToast('Mode lecture seule : aucune modification possible dans cet aperçu.', 'error');
            return false;
          }
          const url = memberId ? `/api/admin/team/${memberId}` : '/api/admin/team';
          const method = memberId ? 'PUT' : 'POST';
          const ok = await adminRequest(url, {
            method,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify(payload),
          });
          if (!ok) return false;
          await loadAdminData(adminToken);
          await onRefreshBootstrap();
          showToast(
            memberId
              ? 'Membre modifié avec succès !'
              : 'Membre ajouté avec succès !'
          );
          return true;
        }}
      />

      <AdminToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
