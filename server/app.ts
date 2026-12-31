import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import {
  claimInitialAdminPassword,
  createAdminToken,
  getAuthConfigStatus,
  requireAdmin,
  requireWritableEnvironment,
  verifyAdminPasscode,
  verifyAdminToken,
} from './auth.ts';
import { getUploadDir, initDatabase } from './db.ts';
import { type TripWritePayload } from './queries.ts';
import { processAndStoreImages } from './storage.ts';
import {
  createAdminFaq,
  createAdminInstagram,
  createAdminTeamMember,
  createAdminTestimonial,
  createCategory,
  createCustomSection,
  createPublicBooking,
  createPublicTestimonial,
  deleteAdminBooking,
  deleteAdminFaq,
  deleteAdminInstagram,
  deleteAdminTeamMember,
  deleteAdminTestimonial,
  deleteCategory,
  deleteCustomSection,
  deleteTripRecord,
  getAdminOverview,
  getBootstrapData,
  getTripDetail,
  getTripDetailWithSimilar,
  listAdminBookings,
  listAdminCategories,
  listAdminCustomSections,
  listAdminFaqs,
  listAdminInstagram,
  listAdminTeam,
  listAdminTestimonials,
  listAdminTrips,
  listPublicTrips,
  listPublishedSlugsForSitemap,
  patchTripFlags,
  reorderCustomSections,
  saveTripRecord,
  StoreError,
  toggleCustomSection,
  updateAdminBooking,
  updateAdminFaq,
  updateAdminInstagram,
  updateAdminTeamMember,
  updateAdminTestimonial,
  updateCategory,
  updateCustomSection,
  updateCustomSectionTrips,
  updateHomepage,
  updateSiteSettings,
} from './store.ts';
import { getRuntimeSafetyStatus, isSupabaseDbConfigured } from './supabase.ts';

dotenv.config();

if (!isSupabaseDbConfigured()) {
  initDatabase();
}

export const app = express();
const UPLOAD_DIR = getUploadDir();

app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  next();
});

// Servir les médias locaux optimisés en WebP (mode repli développement)
if (!isSupabaseDbConfigured()) {
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '365d',
      immutable: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );
}

// Limitation de fréquence en mémoire pour les formulaires publics
const bookingRateWindow = new Map<string, number[]>();
const duplicateBookingWindow = new Map<string, number>();

function checkBookingRateLimit(ip: string, dedupeKey: string): string | null {
  const now = Date.now();
  const timestamps = (bookingRateWindow.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (timestamps.length >= 6) {
    return 'Trop de demandes envoyées récemment. Veuillez patienter quelques minutes avant de réessayer.';
  }
  const lastSame = duplicateBookingWindow.get(dedupeKey);
  if (lastSame && now - lastSame < 90 * 1000) {
    return "Votre demande vient déjà d'être enregistrée. Notre équipe vous contactera très prochainement.";
  }
  timestamps.push(now);
  bookingRateWindow.set(ip, timestamps);
  duplicateBookingWindow.set(dedupeKey, now);
  return null;
}

function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// =============================================================================
// ROUTES SEO : Sitemap XML & Robots.txt
// =============================================================================
app.get('/robots.txt', (req, res) => {
  const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const publishedTrips = await listPublishedSlugsForSitemap();
    const staticPaths = ['', '/sejours', '/voyage-prive', '/a-propos', '/contact'];
    const urls = [
      ...staticPaths.map(
        (p) =>
          `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${p === '' ? '1.0' : '0.8'}</priority></url>`
      ),
      ...publishedTrips.map(
        (t) =>
          `<url><loc>${baseUrl}/sejours/${encodeURIComponent(t.slug)}</loc><lastmod>${(t.updated_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`
      ),
    ].join('');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
  } catch (error) {
    console.error('Sitemap error:', error);
    res.status(500).type('text/plain').send('Erreur lors de la génération du sitemap.');
  }
});

// =============================================================================
// ROUTES PUBLIQUES
// =============================================================================
app.get('/api/bootstrap', async (req, res) => {
  try {
    const includeTrips = req.query.includeTrips === '1' || req.query.includeTrips === 'true';
    const data = await getBootstrapData({ includeTrips });
    res.json(data);
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Impossible de charger les données du site.' });
  }
});

app.get('/api/trips', async (req, res) => {
  try {
    const result = await listPublicTrips({
      q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
      category: typeof req.query.category === 'string' ? req.query.category.trim() : '',
      destination: typeof req.query.destination === 'string' ? req.query.destination.trim() : '',
      region: typeof req.query.region === 'string' ? req.query.region.trim() : '',
      featured: req.query.featured === '1' || req.query.featured === 'true',
      weekly: req.query.weekly === '1' || req.query.weekly === 'true',
      special: req.query.special === '1' || req.query.special === 'true',
      popular: req.query.popular === '1' || req.query.popular === 'true',
      sort: typeof req.query.sort === 'string' ? req.query.sort : 'order',
      page: Math.max(1, Number(req.query.page ?? 1) || 1),
      limit: Math.min(24, Math.max(1, Number(req.query.limit ?? 12) || 12)),
    });
    res.json(result);
  } catch (error) {
    console.error('Trips list error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement des voyages.' });
  }
});

app.get('/api/trips/:slug', async (req, res) => {
  try {
    const result = await getTripDetailWithSimilar(req.params.slug);
    if (!result) {
      res.status(404).json({ error: 'Voyage introuvable ou non publié.' });
      return;
    }
    res.json(result);
  } catch (error) {
    console.error('Trip detail error:', error);
    res.status(500).json({ error: 'Impossible de charger la fiche du voyage.' });
  }
});

app.post('/api/bookings', requireWritableEnvironment, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const source = body.source === 'devis_prive' ? 'devis_prive' : 'web';
    const customerName = String(body.customer_name ?? '').trim();
    const customerPhone = String(body.customer_phone ?? '').trim();
    const customerEmail = String(body.customer_email ?? '').trim();
    const customerNotes = String(body.customer_notes ?? '').trim();
    const departureLabel = String(body.departure_label ?? '').trim();
    const participantsCount = Math.min(
      200,
      Math.max(1, Math.round(Number(body.participants_count ?? 1) || 1))
    );

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Veuillez renseigner votre nom complet.' });
      return;
    }
    if (customerPhone.length < 6) {
      res.status(400).json({ error: 'Veuillez renseigner un numéro de téléphone valide.' });
      return;
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: "Le format de l'adresse e-mail est invalide." });
      return;
    }

    const clientIp = req.ip || 'unknown';
    const tripIdRaw = body.trip_id != null ? Number(body.trip_id) : null;
    const packageIdRaw = body.package_id != null ? Number(body.package_id) : null;
    const dedupeKey = `${clientIp}:${tripIdRaw ?? 'private'}:${customerPhone}`;
    const rateError = checkBookingRateLimit(clientIp, dedupeKey);
    if (rateError) {
      res.status(429).json({ error: rateError });
      return;
    }

    const result = await createPublicBooking({
      source,
      tripIdRaw,
      packageIdRaw,
      customDestination: String(body.custom_destination ?? '').trim(),
      budgetLabel: String(body.budget_label ?? '').trim(),
      departureLabel,
      participantsCount,
      customerName,
      customerPhone,
      customerEmail,
      customerNotes,
    });
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Booking submit error:', error);
    res.status(500).json({ error: "Impossible d'enregistrer votre demande pour le moment." });
  }
});

app.post('/api/testimonials', requireWritableEnvironment, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const authorName = String(body.author_name ?? '').trim();
    const authorCity = String(body.author_city ?? '').trim();
    const tripTitle = String(body.trip_title ?? '').trim();
    const comment = String(body.comment ?? '').trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating ?? 5) || 5)));

    if (authorName.length < 2 || comment.length < 10) {
      res.status(400).json({
        error: "Veuillez renseigner votre nom et un avis d'au moins 10 caractères.",
      });
      return;
    }

    const formattedDate = new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());

    await createPublicTestimonial({
      authorName,
      authorCity,
      tripTitle,
      rating,
      comment,
      formattedDate,
    });

    res.status(201).json({
      message: 'Merci pour votre avis ! Il sera publié après validation par notre équipe.',
    });
  } catch (error) {
    console.error('Testimonial submit error:', error);
    res.status(500).json({ error: "Impossible d'envoyer votre avis." });
  }
});

// =============================================================================
// ROUTES D'AUTHENTIFICATION ADMIN
// =============================================================================
app.get('/api/auth/status', async (req, res) => {
  const config = getAuthConfigStatus();
  const safety = getRuntimeSafetyStatus();
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const check = token ? await verifyAdminToken(token) : { ok: false };
  res.json({
    ...config,
    authenticated: check.ok,
    userEmail: check.email ?? '',
    appEnv: safety.appEnv,
    isPreviewEnvironment: safety.isPreviewEnvironment,
    readOnly: safety.readOnly,
    supabaseDbConfigured: safety.supabaseDbConfigured,
    supabaseAuthConfigured: safety.supabaseAuthConfigured,
    stagingReady: safety.stagingReady,
    stagingMissing: safety.stagingMissing,
    stagingWarning: safety.stagingWarning,
    blockMessage: safety.blockMessage,
  });
});

app.post('/api/auth/setup', requireWritableEnvironment, (req, res) => {
  const config = getAuthConfigStatus();
  if (config.mode === 'supabase') {
    res.status(400).json({
      error: "En mode Supabase, créez votre compte administrateur dans Supabase Auth.",
    });
    return;
  }
  const passcode = String((req.body as Record<string, unknown>).passcode ?? '');
  if (passcode.length < 8) {
    res.status(400).json({
      error: 'Le mot de passe administrateur doit contenir au moins 8 caractères.',
    });
    return;
  }
  const claimed = claimInitialAdminPassword(passcode);
  if (!claimed) {
    res.status(409).json({ error: 'Un accès administrateur est déjà configuré.' });
    return;
  }
  const token = createAdminToken();
  res.status(201).json({ token });
});

app.post('/api/auth/login', requireWritableEnvironment, (req, res) => {
  const status = getAuthConfigStatus();
  if (status.mode === 'supabase') {
    res.status(400).json({
      error: 'En mode Supabase, utilisez la connexion par e-mail et mot de passe.',
    });
    return;
  }
  if (status.needsSetup) {
    res.status(400).json({ error: 'Configuration initiale requise avant la connexion.' });
    return;
  }
  const passcode = String((req.body as Record<string, unknown>).passcode ?? '');
  if (!passcode || !verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'Mot de passe administrateur incorrect.' });
    return;
  }
  const token = createAdminToken();
  res.json({ token });
});

// =============================================================================
// ROUTES D'ADMINISTRATION PROTÉGÉES
// =============================================================================
app.use('/api/admin', requireWritableEnvironment);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase().trim();
    const extMatch = (file.originalname || '').toLowerCase().match(/\.[a-z0-9]+$/);
    const ext = extMatch ? extMatch[0] : '';
    const allowedMime = new Set([
      'image/jpeg',
      'image/jpg',
      'image/pjpeg',
      'image/png',
      'image/x-png',
      'image/webp',
      'image/avif',
    ]);
    const allowedExt = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
    if (allowedMime.has(mime)) {
      cb(null, true);
    } else if ((!mime || mime === 'application/octet-stream') && allowedExt.has(ext)) {
      cb(null, true);
    } else if (mime === 'image/heic' || mime === 'image/heif' || ext === '.heic' || ext === '.heif') {
      cb(new Error("Format d'image non supporté (HEIC). Veuillez convertir la photo en JPG, PNG, WebP ou AVIF."));
    } else {
      cb(new Error("Format d'image non supporté. Utilisez JPG, PNG, WebP ou AVIF."));
    }
  },
});

app.post('/api/admin/upload', requireAdmin, upload.array('files', 10), async (req, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Aucun fichier image reçu.' });
      return;
    }
    const uploaded = await processAndStoreImages(files);
    res.status(201).json({ images: uploaded });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : "Échec du traitement de l'image.",
    });
  }
});

app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const data = await getAdminOverview();
    res.json(data);
  } catch (error) {
    console.error('Overview error:', error);
    res.status(500).json({ error: 'Impossible de charger les indicateurs.' });
  }
});

app.get('/api/admin/trips', requireAdmin, async (_req, res) => {
  try {
    const trips = await listAdminTrips();
    res.json({ trips });
  } catch (error) {
    console.error('Admin trips error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement des voyages.' });
  }
});

app.get('/api/admin/trips/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de voyage invalide.' });
      return;
    }
    const trip = await getTripDetail(id, true);
    if (!trip) {
      res.status(404).json({ error: 'Voyage introuvable.' });
      return;
    }
    res.json({ trip });
  } catch (error) {
    console.error('Admin trip detail error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement du voyage.' });
  }
});

app.post('/api/admin/trips', requireAdmin, async (req, res) => {
  try {
    const payload = req.body as TripWritePayload;
    if (!payload.title?.trim() || !payload.destination?.trim()) {
      res.status(400).json({ error: 'Le titre et la destination du voyage sont obligatoires.' });
      return;
    }
    const id = await saveTripRecord(payload);
    res.status(201).json({ trip: await getTripDetail(id, true) });
  } catch (error) {
    if (error instanceof StoreError) {
      res.status(error.status).json({ error: error.message, detail: error.detail });
      return;
    }
    console.error('Create trip error:', error);
    res.status(500).json({ error: 'Impossible de créer le voyage.' });
  }
});

app.put('/api/admin/trips/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de voyage invalide.' });
      return;
    }
    const payload = req.body as TripWritePayload;
    if (!payload.title?.trim() || !payload.destination?.trim()) {
      res.status(400).json({ error: 'Le titre et la destination du voyage sont obligatoires.' });
      return;
    }
    await saveTripRecord(payload, id);
    res.json({ trip: await getTripDetail(id, true) });
  } catch (error) {
    if (error instanceof StoreError) {
      res.status(error.status).json({ error: error.message, detail: error.detail });
      return;
    }
    if (error && typeof error === 'object' && 'status' in error && (error as { status?: number }).status === 404) {
      res.status(404).json({ error: 'Voyage introuvable.' });
      return;
    }
    console.error('Update trip error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le voyage.' });
  }
});

app.patch('/api/admin/trips/:id/flags', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de voyage invalide.' });
      return;
    }
    const ok = await patchTripFlags(id, req.body as Record<string, unknown>);
    if (!ok) {
      res.status(404).json({ error: 'Voyage introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Patch flags error:', error);
    res.status(500).json({ error: 'Impossible de modifier les options du voyage.' });
  }
});

app.delete('/api/admin/trips/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de voyage invalide.' });
      return;
    }
    await deleteTripRecord(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete trip error:', error);
    res.status(500).json({ error: 'Impossible de supprimer le voyage.' });
  }
});

// Catégories
app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
  try {
    res.json({ categories: await listAdminCategories() });
  } catch (error) {
    console.error('Admin categories error:', error);
    res.status(500).json({ error: 'Impossible de charger les catégories.' });
  }
});

app.post('/api/admin/categories', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!String(b.title ?? '').trim()) {
      res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
      return;
    }
    const id = await createCategory(b);
    res.status(201).json({ id });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Impossible de créer la catégorie.' });
  }
});

app.put('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de catégorie invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (!String(b.title ?? '').trim()) {
      res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
      return;
    }
    const ok = await updateCategory(id, b);
    if (!ok) {
      res.status(404).json({ error: 'Catégorie introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour la catégorie.' });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de catégorie invalide.' });
      return;
    }
    await deleteCategory(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Impossible de supprimer la catégorie.' });
  }
});

// Page d'accueil
app.put('/api/admin/homepage', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    const result = await updateHomepage(
      b.settings as Record<string, unknown> | undefined,
      b.sections as Array<Record<string, unknown>> | undefined
    );
    res.json({ ok: true, ...result });
  } catch (error) {
    console.error('Update homepage error:', error);
    if (error instanceof StoreError) {
      res.status(error.status).json({
        error: error.message,
        ...(error.detail ? { detail: error.detail } : {}),
      });
      return;
    }
    const detail =
      error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '').trim()
        : '';
    res.status(500).json({
      error: "Impossible d'enregistrer les modifications de la page d'accueil.",
      ...(detail ? { detail } : {}),
    });
  }
});

// Sections personnalisées dynamiques de la page d'accueil
app.get('/api/admin/custom-sections', requireAdmin, async (_req, res) => {
  try {
    const result = await listAdminCustomSections();
    res.json(result);
  } catch (error) {
    console.error('List custom sections error:', error);
    res.status(500).json({ error: 'Impossible de charger les sections personnalisées.' });
  }
});

app.post('/api/admin/custom-sections', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    const title = String(b.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Le nom de la section est obligatoire.' });
      return;
    }
    if (title.length > 120) {
      res.status(400).json({ error: 'Le nom de la section ne doit pas dépasser 120 caractères.' });
      return;
    }
    const section = await createCustomSection(b);
    res.status(201).json({ section });
  } catch (error) {
    console.error('Create custom section error:', error);
    res.status(500).json({ error: 'Impossible de créer la section personnalisée.' });
  }
});

// IMPORTANT : enregistré avant /:id pour éviter toute capture par :id
app.put('/api/admin/custom-sections/reorder', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!Array.isArray(b.ordered_ids) || b.ordered_ids.length === 0) {
      res.status(400).json({ error: 'La liste ordered_ids est obligatoire.' });
      return;
    }
    const ok = await reorderCustomSections(b.ordered_ids);
    if (!ok) {
      res.status(400).json({ error: 'Aucun identifiant de section valide fourni.' });
      return;
    }
    const result = await listAdminCustomSections();
    res.json({ ok: true, sections: result.sections });
  } catch (error) {
    console.error('Reorder custom sections error:', error);
    res.status(500).json({ error: "Impossible de réorganiser l'ordre des sections." });
  }
});

app.put('/api/admin/custom-sections/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de section invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const title = String(b.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Le nom de la section est obligatoire.' });
      return;
    }
    if (title.length > 120) {
      res.status(400).json({ error: 'Le nom de la section ne doit pas dépasser 120 caractères.' });
      return;
    }
    const section = await updateCustomSection(id, b);
    if (!section) {
      res.status(404).json({ error: 'Section personnalisée introuvable.' });
      return;
    }
    res.json({ section });
  } catch (error) {
    console.error('Update custom section error:', error);
    res.status(500).json({ error: 'Impossible de modifier la section personnalisée.' });
  }
});

app.patch('/api/admin/custom-sections/:id/trips', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de section invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (!Array.isArray(b.trip_ids)) {
      res.status(400).json({ error: 'La liste trip_ids doit être un tableau.' });
      return;
    }
    const section = await updateCustomSectionTrips(id, b.trip_ids);
    if (!section) {
      res.status(404).json({ error: 'Section personnalisée introuvable.' });
      return;
    }
    res.json({ section });
  } catch (error) {
    console.error('Update custom section trips error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour les voyages de la section.' });
  }
});

app.patch('/api/admin/custom-sections/:id/toggle', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de section invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (typeof b.is_active !== 'boolean') {
      res.status(400).json({ error: 'Le champ is_active (booléen) est obligatoire.' });
      return;
    }
    const section = await toggleCustomSection(id, b.is_active);
    if (!section) {
      res.status(404).json({ error: 'Section personnalisée introuvable.' });
      return;
    }
    res.json({ section });
  } catch (error) {
    console.error('Toggle custom section error:', error);
    res.status(500).json({ error: 'Impossible de modifier le statut de la section.' });
  }
});

app.delete('/api/admin/custom-sections/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de section invalide.' });
      return;
    }
    const deleted = await deleteCustomSection(id);
    if (!deleted) {
      res.status(404).json({ error: 'Section personnalisée introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete custom section error:', error);
    res.status(500).json({ error: 'Impossible de supprimer la section personnalisée.' });
  }
});

// Réservations
app.get('/api/admin/bookings', requireAdmin, async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    res.json({ bookings: await listAdminBookings(status) });
  } catch (error) {
    console.error('Admin bookings error:', error);
    res.status(500).json({ error: 'Impossible de charger les réservations.' });
  }
});

app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de réservation invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const allowedStatuses = new Set(['nouvelle', 'en_cours', 'confirmee', 'refusee', 'annulee']);
    const status = String(b.status ?? 'nouvelle');
    if (!allowedStatuses.has(status)) {
      res.status(400).json({ error: 'Statut de réservation invalide.' });
      return;
    }
    const updated = await updateAdminBooking(id, status, String(b.internal_notes ?? ''));
    if (!updated) {
      res.status(404).json({ error: 'Réservation introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Update booking error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour la réservation.' });
  }
});

app.delete('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de réservation invalide.' });
      return;
    }
    await deleteAdminBooking(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete booking error:', error);
    res.status(500).json({ error: 'Impossible de supprimer la réservation.' });
  }
});

// Témoignages
app.get('/api/admin/testimonials', requireAdmin, async (_req, res) => {
  try {
    res.json({ testimonials: await listAdminTestimonials() });
  } catch (error) {
    console.error('Admin testimonials error:', error);
    res.status(500).json({ error: 'Impossible de charger les témoignages.' });
  }
});

app.post('/api/admin/testimonials', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!String(b.author_name ?? '').trim() || !String(b.comment ?? '').trim()) {
      res.status(400).json({ error: 'Le nom du client et le commentaire sont obligatoires.' });
      return;
    }
    const id = await createAdminTestimonial(b);
    res.status(201).json({ id });
  } catch (error) {
    console.error('Create testimonial error:', error);
    if (error instanceof StoreError) {
      res.status(error.status).json({
        error: error.message,
        ...(error.detail ? { detail: error.detail } : {}),
      });
      return;
    }
    res.status(500).json({ error: "Impossible d'ajouter le témoignage." });
  }
});

app.put('/api/admin/testimonials/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de témoignage invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (!String(b.author_name ?? '').trim() || !String(b.comment ?? '').trim()) {
      res.status(400).json({ error: 'Le nom du client et le commentaire sont obligatoires.' });
      return;
    }
    const ok = await updateAdminTestimonial(id, b);
    if (!ok) {
      res.status(404).json({ error: 'Témoignage introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Update testimonial error:', error);
    if (error instanceof StoreError) {
      res.status(error.status).json({
        error: error.message,
        ...(error.detail ? { detail: error.detail } : {}),
      });
      return;
    }
    res.status(500).json({ error: 'Impossible de modifier le témoignage.' });
  }
});

app.delete('/api/admin/testimonials/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de témoignage invalide.' });
      return;
    }
    await deleteAdminTestimonial(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete testimonial error:', error);
    res.status(500).json({ error: 'Impossible de supprimer le témoignage.' });
  }
});

// Équipe
app.get('/api/admin/team', requireAdmin, async (_req, res) => {
  try {
    res.json({ team: await listAdminTeam() });
  } catch (error) {
    console.error('Admin team error:', error);
    res.status(500).json({ error: "Impossible de charger l'équipe." });
  }
});

app.post('/api/admin/team', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!String(b.name ?? '').trim() || !String(b.role ?? '').trim()) {
      res.status(400).json({ error: 'Le nom et la fonction du membre sont obligatoires.' });
      return;
    }
    const id = await createAdminTeamMember(b);
    res.status(201).json({ id });
  } catch (error) {
    console.error('Create team error:', error);
    res.status(500).json({ error: "Impossible d'ajouter ce membre." });
  }
});

app.put('/api/admin/team/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de membre invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (!String(b.name ?? '').trim() || !String(b.role ?? '').trim()) {
      res.status(400).json({ error: 'Le nom et la fonction du membre sont obligatoires.' });
      return;
    }
    const ok = await updateAdminTeamMember(id, b);
    if (!ok) {
      res.status(404).json({ error: 'Membre introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Update team error:', error);
    res.status(500).json({ error: 'Impossible de modifier ce membre.' });
  }
});

app.delete('/api/admin/team/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de membre invalide.' });
      return;
    }
    await deleteAdminTeamMember(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete team error:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce membre.' });
  }
});

// FAQ
app.get('/api/admin/faqs', requireAdmin, async (_req, res) => {
  try {
    res.json({ faqs: await listAdminFaqs() });
  } catch (error) {
    console.error('Admin faqs error:', error);
    res.status(500).json({ error: 'Impossible de charger la FAQ.' });
  }
});

app.post('/api/admin/faqs', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!String(b.question ?? '').trim() || !String(b.answer ?? '').trim()) {
      res.status(400).json({ error: 'La question et la réponse sont obligatoires.' });
      return;
    }
    const id = await createAdminFaq(b);
    res.status(201).json({ id });
  } catch (error) {
    console.error('Create faq error:', error);
    res.status(500).json({ error: "Impossible d'ajouter cette question." });
  }
});

app.put('/api/admin/faqs/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de question invalide.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    if (!String(b.question ?? '').trim() || !String(b.answer ?? '').trim()) {
      res.status(400).json({ error: 'La question et la réponse sont obligatoires.' });
      return;
    }
    const ok = await updateAdminFaq(id, b);
    if (!ok) {
      res.status(404).json({ error: 'Question FAQ introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Update faq error:', error);
    res.status(500).json({ error: 'Impossible de modifier cette question.' });
  }
});

app.delete('/api/admin/faqs/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de question invalide.' });
      return;
    }
    await deleteAdminFaq(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete faq error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette question.' });
  }
});

// Instagram
app.get('/api/admin/instagram', requireAdmin, async (_req, res) => {
  try {
    res.json({ posts: await listAdminInstagram() });
  } catch (error) {
    console.error('Admin instagram error:', error);
    res.status(500).json({ error: 'Impossible de charger la galerie Instagram.' });
  }
});

app.post('/api/admin/instagram', requireAdmin, async (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    if (!String(b.image_url ?? '').trim()) {
      res.status(400).json({ error: "L'URL de l'image est obligatoire." });
      return;
    }
    const id = await createAdminInstagram(b);
    res.status(201).json({ id });
  } catch (error) {
    console.error('Create instagram error:', error);
    if (error instanceof StoreError) {
      res.status(error.status).json({ error: error.message, detail: error.detail });
      return;
    }
    res.status(500).json({ error: "Impossible d'ajouter la photo Instagram." });
  }
});

app.put('/api/admin/instagram/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de publication invalide.' });
      return;
    }
    await updateAdminInstagram(id, req.body as Record<string, unknown>);
    res.json({ ok: true });
  } catch (error) {
    console.error('Update instagram error:', error);
    if (error instanceof StoreError) {
      res.status(error.status).json({ error: error.message, detail: error.detail });
      return;
    }
    res.status(500).json({ error: 'Impossible de modifier la publication Instagram.' });
  }
});

app.delete('/api/admin/instagram/:id', requireAdmin, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de publication invalide.' });
      return;
    }
    await deleteAdminInstagram(id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete instagram error:', error);
    res.status(500).json({ error: 'Impossible de supprimer la photo Instagram.' });
  }
});

// Paramètres du site
app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    await updateSiteSettings(req.body as Record<string, unknown>);
    res.json({ ok: true });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: "Impossible d'enregistrer les paramètres." });
  }
});

// Fallback JSON 404 pour toute route /api/* inconnue
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Point de terminaison API introuvable.' });
});

// Gestion centralisée des erreurs Multer, JSON invalide et erreurs inattendues
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: "L'image dépasse la taille maximale autorisée (10 Mo par fichier).",
        });
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({
          error: 'Trop de fichiers envoyés simultanément (maximum 10 par lot).',
        });
        return;
      }
      res.status(400).json({
        error: "Erreur lors du téléversement du fichier image.",
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Corps JSON invalide.' });
      return;
    }
    if (err instanceof Error && err.message.includes("Format d'image non supporté")) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Erreur interne du serveur.' });
  }
);
