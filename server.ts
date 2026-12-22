import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { createServer as createViteServer } from 'vite';
import {
  claimInitialAdminPassword,
  createAdminToken,
  getAuthConfigStatus,
  requireAdmin,
  verifyAdminPasscode,
  verifyAdminToken,
} from './server/auth.ts';
import { db, getUploadDir, initDatabase } from './server/db.ts';
import {
  getTripFullByIdOrSlug,
  hydrateTripSummary,
  saveTrip,
  slugify,
  type TripWritePayload,
} from './server/queries.ts';

dotenv.config();
initDatabase();

const app = express();
const PORT = 3000;
const UPLOAD_DIR = getUploadDir();

app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Servir les médias téléversés et optimisés en WebP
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

// Anti-spam / limitation de fréquence en mémoire pour les formulaires publics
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
    return 'Votre demande vient déjà d\'être enregistrée. Notre équipe vous contactera très prochainement.';
  }
  timestamps.push(now);
  bookingRateWindow.set(ip, timestamps);
  duplicateBookingWindow.set(dedupeKey, now);
  return null;
}

function parseSafeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// =============================================================================
// ROUTES SEO : Sitemap XML & Robots.txt
// =============================================================================
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const publishedTrips = db
    .prepare("SELECT slug, updated_at FROM trips WHERE status = 'published' ORDER BY sort_order ASC")
    .all() as Array<{ slug: string; updated_at: string }>;

  const staticPaths = ['', '/sejours', '/voyage-prive', '/a-propos', '/contact'];
  const urls = [
    ...staticPaths.map(
      (p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${p === '' ? '1.0' : '0.8'}</priority></url>`
    ),
    ...publishedTrips.map(
      (t) =>
        `<url><loc>${baseUrl}/sejours/${encodeURIComponent(t.slug)}</loc><lastmod>${(t.updated_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`
    ),
  ].join('');

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
  );
});

// =============================================================================
// ROUTES PUBLIQUES
// =============================================================================
app.get('/api/bootstrap', (_req, res) => {
  try {
    const siteSettings = db.prepare('SELECT * FROM site_settings WHERE id = 1').get();
    const homeRow = db.prepare('SELECT * FROM homepage_settings WHERE id = 1').get() as Record<string, unknown>;
    const homepageSettings = {
      ...homeRow,
      stats: parseSafeJson(homeRow.stats_json, []),
      why_items: parseSafeJson(homeRow.why_items_json, []),
      pillars: parseSafeJson(homeRow.pillars_json, []),
    };
    const homepageSections = db
      .prepare('SELECT * FROM homepage_sections ORDER BY sort_order ASC, id ASC')
      .all()
      .map((s: Record<string, unknown>) => ({
        ...s,
        is_visible: Boolean(s.is_visible),
      }));

    const categories = db
      .prepare(`
        SELECT c.*, (
          SELECT COUNT(*) FROM trips t WHERE t.category_id = c.id AND t.status = 'published'
        ) as trip_count
        FROM trip_categories c
        WHERE c.is_active = 1
        ORDER BY c.sort_order ASC, c.id ASC
      `)
      .all()
      .map((c: Record<string, unknown>) => ({ ...c, is_active: Boolean(c.is_active) }));

    const testimonials = db
      .prepare('SELECT * FROM testimonials WHERE is_published = 1 ORDER BY sort_order ASC, id DESC')
      .all()
      .map((t: Record<string, unknown>) => ({
        ...t,
        is_verified: Boolean(t.is_verified),
        is_published: Boolean(t.is_published),
      }));

    const team = db
      .prepare('SELECT * FROM team_members WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
      .all()
      .map((m: Record<string, unknown>) => ({ ...m, is_active: Boolean(m.is_active) }));

    const faqs = db
      .prepare('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
      .all()
      .map((f: Record<string, unknown>) => ({ ...f, is_published: Boolean(f.is_published) }));

    const instagram = db
      .prepare('SELECT * FROM instagram_posts WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
      .all()
      .map((p: Record<string, unknown>) => ({ ...p, is_published: Boolean(p.is_published) }));

    const totalPublishedRow = db
      .prepare("SELECT COUNT(*) as total FROM trips WHERE status = 'published'")
      .get() as { total: number };

    res.json({
      siteSettings,
      homepageSettings,
      homepageSections,
      categories,
      testimonials,
      team,
      faqs,
      instagram,
      totalPublishedTrips: totalPublishedRow.total,
    });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Impossible de charger les données du site.' });
  }
});

app.get('/api/trips', (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const destination = typeof req.query.destination === 'string' ? req.query.destination.trim() : '';
    const region = typeof req.query.region === 'string' ? req.query.region.trim() : '';
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const weekly = req.query.weekly === '1' || req.query.weekly === 'true';
    const special = req.query.special === '1' || req.query.special === 'true';
    const popular = req.query.popular === '1' || req.query.popular === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'order';
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(24, Math.max(1, Number(req.query.limit ?? 12) || 12));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["t.status = 'published'"];
    const params: Array<string | number> = [];

    if (q) {
      conditions.push('(t.title LIKE ? OR t.destination LIKE ? OR t.short_description LIKE ? OR t.departure_cities LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    if (category) {
      if (/^\d+$/.test(category)) {
        conditions.push('t.category_id = ?');
        params.push(Number(category));
      } else {
        conditions.push('c.slug = ?');
        params.push(category);
      }
    }
    if (destination) {
      conditions.push('t.destination LIKE ?');
      params.push(`%${destination}%`);
    }
    if (region) {
      conditions.push('t.region LIKE ?');
      params.push(`%${region}%`);
    }
    if (featured) conditions.push('t.is_featured = 1');
    if (weekly) conditions.push('t.is_weekly = 1');
    if (special) conditions.push('t.is_special_offer = 1');
    if (popular) conditions.push('t.is_popular = 1');

    const whereSql = conditions.join(' AND ');
    const orderSql =
      sort === 'price_asc'
        ? 't.base_price ASC, t.sort_order ASC'
        : sort === 'price_desc'
          ? 't.base_price DESC, t.sort_order ASC'
          : sort === 'recent'
            ? 't.id DESC'
            : 't.sort_order ASC, t.id DESC';

    const countRow = db
      .prepare(
        `SELECT COUNT(*) as total FROM trips t LEFT JOIN trip_categories c ON c.id = t.category_id WHERE ${whereSql}`
      )
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
         FROM trips t
         LEFT JOIN trip_categories c ON c.id = t.category_id
         WHERE ${whereSql}
         ORDER BY ${orderSql}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const destinations = db
      .prepare("SELECT DISTINCT destination FROM trips WHERE status = 'published' ORDER BY destination ASC")
      .all()
      .map((r: Record<string, unknown>) => String(r.destination));

    res.json({
      trips: rows.map(hydrateTripSummary),
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
      destinations,
    });
  } catch (error) {
    console.error('Trips list error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement des voyages.' });
  }
});

app.get('/api/trips/:slug', (req, res) => {
  try {
    const trip = getTripFullByIdOrSlug(req.params.slug, false);
    if (!trip) {
      res.status(404).json({ error: 'Voyage introuvable ou non publié.' });
      return;
    }

    const similarRows = db
      .prepare(
        `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
         FROM trips t
         LEFT JOIN trip_categories c ON c.id = t.category_id
         WHERE t.status = 'published' AND t.id != ?
         ORDER BY (CASE WHEN t.category_id = ? THEN 0 ELSE 1 END), t.sort_order ASC
         LIMIT 3`
      )
      .all(trip.id, trip.category_id ?? -1) as Array<Record<string, unknown>>;

    res.json({
      trip,
      similarTrips: similarRows.map(hydrateTripSummary),
    });
  } catch (error) {
    console.error('Trip detail error:', error);
    res.status(500).json({ error: 'Impossible de charger la fiche du voyage.' });
  }
});

app.post('/api/bookings', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const source = body.source === 'devis_prive' ? 'devis_prive' : 'web';
    const customerName = String(body.customer_name ?? '').trim();
    const customerPhone = String(body.customer_phone ?? '').trim();
    const customerEmail = String(body.customer_email ?? '').trim();
    const customerNotes = String(body.customer_notes ?? '').trim();
    const departureLabel = String(body.departure_label ?? '').trim();
    const participantsCount = Math.min(200, Math.max(1, Math.round(Number(body.participants_count ?? 1) || 1)));

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Veuillez renseigner votre nom complet.' });
      return;
    }
    if (customerPhone.length < 6) {
      res.status(400).json({ error: 'Veuillez renseigner un numéro de téléphone valide.' });
      return;
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'Le format de l\'adresse e-mail est invalide.' });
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

    let tripTitleSnapshot = 'Demande de voyage privé sur-mesure';
    let packageNameSnapshot = '';
    let referencePriceSnapshot = 0;
    let verifiedTripId: number | null = null;
    let verifiedPackageId: number | null = null;

    if (source === 'web') {
      if (!tripIdRaw) {
        res.status(400).json({ error: 'Voyage sélectionné manquant.' });
        return;
      }
      const trip = db
        .prepare("SELECT id, title, base_price FROM trips WHERE id = ? AND status = 'published'")
        .get(tripIdRaw) as { id: number; title: string; base_price: number } | undefined;

      if (!trip) {
        res.status(404).json({ error: 'Le voyage demandé n\'est plus disponible.' });
        return;
      }

      verifiedTripId = trip.id;
      tripTitleSnapshot = trip.title;
      referencePriceSnapshot = trip.base_price;

      if (packageIdRaw) {
        const pkg = db
          .prepare('SELECT id, name, price FROM trip_packages WHERE id = ? AND trip_id = ?')
          .get(packageIdRaw, trip.id) as { id: number; name: string; price: number } | undefined;
        if (pkg) {
          verifiedPackageId = pkg.id;
          packageNameSnapshot = pkg.name;
          referencePriceSnapshot = pkg.price;
        }
      }
    } else {
      const customDestination = String(body.custom_destination ?? '').trim();
      tripTitleSnapshot = customDestination
        ? `Voyage privé sur-mesure — ${customDestination}`
        : 'Demande de voyage privé sur-mesure';
      packageNameSnapshot = String(body.budget_label ?? 'Devis personnalisé').trim();
    }

    const insert = db
      .prepare(`
        INSERT INTO bookings (
          trip_id, package_id, trip_title_snapshot, package_name_snapshot,
          reference_price_snapshot, departure_label, participants_count,
          customer_name, customer_phone, customer_email, customer_notes,
          status, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nouvelle', ?)
      `)
      .run(
        verifiedTripId,
        verifiedPackageId,
        tripTitleSnapshot,
        packageNameSnapshot,
        referencePriceSnapshot,
        departureLabel,
        participantsCount,
        customerName,
        customerPhone,
        customerEmail,
        customerNotes,
        source
      );

    res.status(201).json({
      id: Number(insert.lastInsertRowid),
      message:
        'Votre demande de réservation a bien été transmise à AL TOUGHA. Un conseiller vous contactera prochainement pour confirmer les disponibilités.',
      snapshot: {
        trip_title: tripTitleSnapshot,
        package_name: packageNameSnapshot,
        reference_price: referencePriceSnapshot,
      },
    });
  } catch (error) {
    console.error('Booking submit error:', error);
    res.status(500).json({ error: 'Impossible d\'enregistrer votre demande pour le moment.' });
  }
});

app.post('/api/testimonials', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const authorName = String(body.author_name ?? '').trim();
    const authorCity = String(body.author_city ?? '').trim();
    const tripTitle = String(body.trip_title ?? '').trim();
    const comment = String(body.comment ?? '').trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating ?? 5) || 5)));

    if (authorName.length < 2 || comment.length < 10) {
      res.status(400).json({ error: 'Veuillez renseigner votre nom et un avis d\'au moins 10 caractères.' });
      return;
    }

    const formattedDate = new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());

    db.prepare(
      'INSERT INTO testimonials (author_name, author_city, trip_title, rating, comment, published_date, is_verified, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 99)'
    ).run(authorName, authorCity, tripTitle, rating, comment, formattedDate);

    res.status(201).json({
      message: 'Merci pour votre avis ! Il sera publié après validation par notre équipe.',
    });
  } catch (error) {
    console.error('Testimonial submit error:', error);
    res.status(500).json({ error: 'Impossible d\'envoyer votre avis.' });
  }
});

// =============================================================================
// ROUTES D'AUTHENTIFICATION ADMIN
// =============================================================================
app.get('/api/auth/status', (req, res) => {
  const config = getAuthConfigStatus();
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const authenticated = token ? verifyAdminToken(token) : false;
  res.json({
    ...config,
    authenticated,
  });
});

app.post('/api/auth/setup', (req, res) => {
  const passcode = String((req.body as Record<string, unknown>).passcode ?? '');
  if (passcode.length < 8) {
    res.status(400).json({ error: 'Le mot de passe administrateur doit contenir au moins 8 caractères.' });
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

app.post('/api/auth/login', (req, res) => {
  const status = getAuthConfigStatus();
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
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
    if (allowed.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Format d\'image non supporté. Utilisez JPG, PNG, WebP ou AVIF.'));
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

    const uploaded = [];
    for (const file of files) {
      const id = crypto.randomBytes(8).toString('hex');
      const baseName = `${Date.now()}_${id}`;

      const variants: Array<{ suffix: string; width: number; quality: number }> = [
        { suffix: 'thumb', width: 360, quality: 78 },
        { suffix: 'card', width: 760, quality: 82 },
        { suffix: 'large', width: 1440, quality: 85 },
      ];

      const urls: Record<string, string> = {};
      for (const v of variants) {
        const filename = `${baseName}_${v.suffix}.webp`;
        const resolved = path.resolve(UPLOAD_DIR, filename);
        if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
          throw new Error('Chemin de fichier invalide.');
        }
        await sharp(file.buffer)
          .rotate()
          .resize({ width: v.width, withoutEnlargement: true })
          .webp({ quality: v.quality })
          .toFile(resolved);
        urls[v.suffix] = `/uploads/${filename}`;
      }

      uploaded.push({
        url_thumb: urls.thumb,
        url_card: urls.card,
        url_large: urls.large,
        alt_text: path.parse(file.originalname).name.replace(/[-_]+/g, ' '),
      });
    }

    res.status(201).json({ images: uploaded });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Échec du traitement de l\'image.',
    });
  }
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  try {
    const tripStats = db
      .prepare(`
        SELECT
          COUNT(*) as totalTrips,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as publishedTrips,
          SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draftTrips
        FROM trips
      `)
      .get() as Record<string, number>;

    const bookingStats = db
      .prepare(`
        SELECT
          COUNT(*) as totalBookings,
          SUM(CASE WHEN status = 'nouvelle' THEN 1 ELSE 0 END) as newBookings,
          SUM(CASE WHEN status = 'confirmee' THEN 1 ELSE 0 END) as confirmedBookings,
          SUM(CASE WHEN status = 'en_cours' THEN 1 ELSE 0 END) as pendingBookings
        FROM bookings
      `)
      .get() as Record<string, number>;

    const recentBookings = db
      .prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 6')
      .all();

    res.json({
      kpis: {
        totalTrips: Number(tripStats.totalTrips ?? 0),
        publishedTrips: Number(tripStats.publishedTrips ?? 0),
        draftTrips: Number(tripStats.draftTrips ?? 0),
        totalBookings: Number(bookingStats.totalBookings ?? 0),
        newBookings: Number(bookingStats.newBookings ?? 0),
        confirmedBookings: Number(bookingStats.confirmedBookings ?? 0),
        pendingBookings: Number(bookingStats.pendingBookings ?? 0),
      },
      recentBookings,
    });
  } catch (error) {
    console.error('Overview error:', error);
    res.status(500).json({ error: 'Impossible de charger les indicateurs.' });
  }
});

app.get('/api/admin/trips', requireAdmin, (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
         FROM trips t
         LEFT JOIN trip_categories c ON c.id = t.category_id
         ORDER BY t.sort_order ASC, t.id DESC`
      )
      .all() as Array<Record<string, unknown>>;
    res.json({ trips: rows.map(hydrateTripSummary) });
  } catch (error) {
    console.error('Admin trips error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement des voyages.' });
  }
});

app.get('/api/admin/trips/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const trip = getTripFullByIdOrSlug(id, true);
  if (!trip) {
    res.status(404).json({ error: 'Voyage introuvable.' });
    return;
  }
  res.json({ trip });
});

app.post('/api/admin/trips', requireAdmin, (req, res) => {
  try {
    const payload = req.body as TripWritePayload;
    if (!payload.title?.trim() || !payload.destination?.trim()) {
      res.status(400).json({ error: 'Le titre et la destination du voyage sont obligatoires.' });
      return;
    }
    const id = saveTrip(payload);
    res.status(201).json({ trip: getTripFullByIdOrSlug(id, true) });
  } catch (error) {
    console.error('Create trip error:', error);
    res.status(500).json({ error: 'Impossible de créer le voyage.' });
  }
});

app.put('/api/admin/trips/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const payload = req.body as TripWritePayload;
    if (!payload.title?.trim() || !payload.destination?.trim()) {
      res.status(400).json({ error: 'Le titre et la destination du voyage sont obligatoires.' });
      return;
    }
    saveTrip(payload, id);
    res.json({ trip: getTripFullByIdOrSlug(id, true) });
  } catch (error) {
    console.error('Update trip error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le voyage.' });
  }
});

app.patch('/api/admin/trips/:id/flags', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body as Record<string, unknown>;
    const current = db.prepare('SELECT * FROM trips WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!current) {
      res.status(404).json({ error: 'Voyage introuvable.' });
      return;
    }

    const status =
      body.status === 'published' || body.status === 'draft' ? body.status : String(current.status);
    const is_featured =
      typeof body.is_featured === 'boolean' ? (body.is_featured ? 1 : 0) : Number(current.is_featured);
    const is_weekly =
      typeof body.is_weekly === 'boolean' ? (body.is_weekly ? 1 : 0) : Number(current.is_weekly);
    const is_special_offer =
      typeof body.is_special_offer === 'boolean'
        ? body.is_special_offer
          ? 1
          : 0
        : Number(current.is_special_offer);
    const is_popular =
      typeof body.is_popular === 'boolean' ? (body.is_popular ? 1 : 0) : Number(current.is_popular);
    const sort_order =
      typeof body.sort_order === 'number' ? Math.round(body.sort_order) : Number(current.sort_order);

    db.prepare(
      `UPDATE trips SET status = ?, is_featured = ?, is_weekly = ?, is_special_offer = ?, is_popular = ?, sort_order = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, is_featured, is_weekly, is_special_offer, is_popular, sort_order, id);

    res.json({ ok: true });
  } catch (error) {
    console.error('Patch flags error:', error);
    res.status(500).json({ error: 'Impossible de modifier les options du voyage.' });
  }
});

app.delete('/api/admin/trips/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM trips WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Catégories
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const categories = db
    .prepare('SELECT * FROM trip_categories ORDER BY sort_order ASC, id ASC')
    .all()
    .map((c: Record<string, unknown>) => ({ ...c, is_active: Boolean(c.is_active) }));
  res.json({ categories });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const title = String(b.title ?? '').trim();
  if (!title) {
    res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
    return;
  }
  const slug = slugify(String(b.slug ?? '') || title);
  const resInsert = db
    .prepare(
      'INSERT INTO trip_categories (title, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      title,
      slug,
      String(b.description ?? '').trim(),
      String(b.image_url ?? '').trim(),
      Number(b.sort_order ?? 0),
      b.is_active === false ? 0 : 1
    );
  res.status(201).json({ id: Number(resInsert.lastInsertRowid) });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body as Record<string, unknown>;
  const title = String(b.title ?? '').trim();
  if (!title) {
    res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
    return;
  }
  const slug = slugify(String(b.slug ?? '') || title);
  db.prepare(
    'UPDATE trip_categories SET title = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
  ).run(
    title,
    slug,
    String(b.description ?? '').trim(),
    String(b.image_url ?? '').trim(),
    Number(b.sort_order ?? 0),
    b.is_active === false ? 0 : 1,
    id
  );
  res.json({ ok: true });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM trip_categories WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Page d'accueil
app.put('/api/admin/homepage', requireAdmin, (req, res) => {
  try {
    const b = req.body as Record<string, unknown>;
    const settings = b.settings as Record<string, unknown> | undefined;
    const sections = b.sections as Array<Record<string, unknown>> | undefined;

    if (settings) {
      db.prepare(`
        UPDATE homepage_settings SET
          hero_badge = ?, hero_title_line1 = ?, hero_title_highlight = ?, hero_title_line2 = ?,
          hero_description = ?, hero_primary_cta_label = ?, hero_secondary_cta_label = ?,
          stats_json = ?, featured_kicker = ?, featured_title = ?, featured_subtitle = ?,
          weekly_title = ?, weekly_subtitle = ?, category_showcase_id = ?,
          special_offers_title = ?, special_offers_subtitle = ?,
          private_badge = ?, private_title = ?, private_description = ?, private_cta_label = ?,
          why_kicker = ?, why_title = ?, why_subtitle = ?, why_items_json = ?,
          team_kicker = ?, team_title = ?, team_subtitle = ?,
          pillars_title = ?, pillars_json = ?,
          testimonials_badge = ?, testimonials_title = ?, testimonials_subtitle = ?,
          instagram_title = ?, instagram_subtitle = ?,
          faq_kicker = ?, faq_title = ?, faq_subtitle = ?,
          updated_at = datetime('now')
        WHERE id = 1
      `).run(
        String(settings.hero_badge ?? ''),
        String(settings.hero_title_line1 ?? ''),
        String(settings.hero_title_highlight ?? ''),
        String(settings.hero_title_line2 ?? ''),
        String(settings.hero_description ?? ''),
        String(settings.hero_primary_cta_label ?? ''),
        String(settings.hero_secondary_cta_label ?? ''),
        JSON.stringify(settings.stats ?? []),
        String(settings.featured_kicker ?? ''),
        String(settings.featured_title ?? ''),
        String(settings.featured_subtitle ?? ''),
        String(settings.weekly_title ?? ''),
        String(settings.weekly_subtitle ?? ''),
        settings.category_showcase_id != null ? Number(settings.category_showcase_id) : null,
        String(settings.special_offers_title ?? ''),
        String(settings.special_offers_subtitle ?? ''),
        String(settings.private_badge ?? ''),
        String(settings.private_title ?? ''),
        String(settings.private_description ?? ''),
        String(settings.private_cta_label ?? ''),
        String(settings.why_kicker ?? ''),
        String(settings.why_title ?? ''),
        String(settings.why_subtitle ?? ''),
        JSON.stringify(settings.why_items ?? []),
        String(settings.team_kicker ?? ''),
        String(settings.team_title ?? ''),
        String(settings.team_subtitle ?? ''),
        String(settings.pillars_title ?? ''),
        JSON.stringify(settings.pillars ?? []),
        String(settings.testimonials_badge ?? ''),
        String(settings.testimonials_title ?? ''),
        String(settings.testimonials_subtitle ?? ''),
        String(settings.instagram_title ?? ''),
        String(settings.instagram_subtitle ?? ''),
        String(settings.faq_kicker ?? ''),
        String(settings.faq_title ?? ''),
        String(settings.faq_subtitle ?? '')
      );
    }

    if (Array.isArray(sections)) {
      const stmt = db.prepare(
        'UPDATE homepage_sections SET is_visible = ?, sort_order = ? WHERE id = ?'
      );
      for (const s of sections) {
        stmt.run(s.is_visible ? 1 : 0, Number(s.sort_order ?? 0), Number(s.id));
      }
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Update homepage error:', error);
    res.status(500).json({ error: 'Impossible d\'enregistrer les modifications de la page d\'accueil.' });
  }
});

// Réservations
app.get('/api/admin/bookings', requireAdmin, (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const rows = status
    ? db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY id DESC').all(status)
    : db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  res.json({ bookings: rows });
});

app.patch('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body as Record<string, unknown>;
  const allowedStatuses = new Set(['nouvelle', 'en_cours', 'confirmee', 'refusee', 'annulee']);
  const status = String(b.status ?? 'nouvelle');
  if (!allowedStatuses.has(status)) {
    res.status(400).json({ error: 'Statut de réservation invalide.' });
    return;
  }
  db.prepare(
    "UPDATE bookings SET status = ?, internal_notes = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(status, String(b.internal_notes ?? ''), id);
  res.json({ ok: true });
});

app.delete('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM bookings WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Témoignages
app.get('/api/admin/testimonials', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC')
    .all()
    .map((t: Record<string, unknown>) => ({
      ...t,
      is_verified: Boolean(t.is_verified),
      is_published: Boolean(t.is_published),
    }));
  res.json({ testimonials: rows });
});

app.post('/api/admin/testimonials', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const r = db
    .prepare(
      'INSERT INTO testimonials (author_name, author_city, trip_title, rating, comment, published_date, is_verified, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      String(b.author_name ?? '').trim(),
      String(b.author_city ?? '').trim(),
      String(b.trip_title ?? '').trim(),
      Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
      String(b.comment ?? '').trim(),
      String(b.published_date ?? '').trim() ||
        new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()),
      b.is_verified === false ? 0 : 1,
      b.is_published === false ? 0 : 1,
      Number(b.sort_order ?? 0)
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

app.put('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(
    'UPDATE testimonials SET author_name = ?, author_city = ?, trip_title = ?, rating = ?, comment = ?, published_date = ?, is_verified = ?, is_published = ?, sort_order = ? WHERE id = ?'
  ).run(
    String(b.author_name ?? '').trim(),
    String(b.author_city ?? '').trim(),
    String(b.trip_title ?? '').trim(),
    Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
    String(b.comment ?? '').trim(),
    String(b.published_date ?? '').trim(),
    b.is_verified ? 1 : 0,
    b.is_published ? 1 : 0,
    Number(b.sort_order ?? 0),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Équipe
app.get('/api/admin/team', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM team_members ORDER BY sort_order ASC, id ASC')
    .all()
    .map((m: Record<string, unknown>) => ({ ...m, is_active: Boolean(m.is_active) }));
  res.json({ team: rows });
});

app.post('/api/admin/team', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const r = db
    .prepare(
      'INSERT INTO team_members (name, role, bio, photo_url, instagram_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      String(b.name ?? '').trim(),
      String(b.role ?? '').trim(),
      String(b.bio ?? '').trim(),
      String(b.photo_url ?? '').trim(),
      String(b.instagram_url ?? '').trim(),
      Number(b.sort_order ?? 0),
      b.is_active === false ? 0 : 1
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

app.put('/api/admin/team/:id', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(
    'UPDATE team_members SET name = ?, role = ?, bio = ?, photo_url = ?, instagram_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
  ).run(
    String(b.name ?? '').trim(),
    String(b.role ?? '').trim(),
    String(b.bio ?? '').trim(),
    String(b.photo_url ?? '').trim(),
    String(b.instagram_url ?? '').trim(),
    Number(b.sort_order ?? 0),
    b.is_active === false ? 0 : 1,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/team/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM team_members WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// FAQ
app.get('/api/admin/faqs', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC')
    .all()
    .map((f: Record<string, unknown>) => ({ ...f, is_published: Boolean(f.is_published) }));
  res.json({ faqs: rows });
});

app.post('/api/admin/faqs', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const r = db
    .prepare('INSERT INTO faqs (question, answer, sort_order, is_published) VALUES (?, ?, ?, ?)')
    .run(
      String(b.question ?? '').trim(),
      String(b.answer ?? '').trim(),
      Number(b.sort_order ?? 0),
      b.is_published === false ? 0 : 1
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

app.put('/api/admin/faqs/:id', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare('UPDATE faqs SET question = ?, answer = ?, sort_order = ?, is_published = ? WHERE id = ?').run(
    String(b.question ?? '').trim(),
    String(b.answer ?? '').trim(),
    Number(b.sort_order ?? 0),
    b.is_published === false ? 0 : 1,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/faqs/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Instagram
app.get('/api/admin/instagram', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM instagram_posts ORDER BY sort_order ASC, id ASC')
    .all()
    .map((p: Record<string, unknown>) => ({ ...p, is_published: Boolean(p.is_published) }));
  res.json({ posts: rows });
});

app.post('/api/admin/instagram', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const r = db
    .prepare('INSERT INTO instagram_posts (image_url, caption, post_url, sort_order, is_published) VALUES (?, ?, ?, ?, ?)')
    .run(
      String(b.image_url ?? '').trim(),
      String(b.caption ?? '').trim(),
      String(b.post_url ?? '').trim(),
      Number(b.sort_order ?? 0),
      b.is_published === false ? 0 : 1
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

app.delete('/api/admin/instagram/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM instagram_posts WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Paramètres du site
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(`
    UPDATE site_settings SET
      agency_name = ?, logo_url = ?, tagline = ?,
      top_bar_departures = ?, top_bar_destinations = ?,
      phone = ?, whatsapp = ?, email = ?, address = ?,
      instagram_url = ?, instagram_handle = ?, facebook_url = ?, tiktok_url = ?,
      footer_description = ?, terms_content = ?, privacy_content = ?, cancellation_general_content = ?,
      updated_at = datetime('now')
    WHERE id = 1
  `).run(
    String(b.agency_name ?? 'AL TOUGHA').trim() || 'AL TOUGHA',
    String(b.logo_url ?? '').trim(),
    String(b.tagline ?? '').trim(),
    String(b.top_bar_departures ?? '').trim(),
    String(b.top_bar_destinations ?? '').trim(),
    String(b.phone ?? '').trim(),
    String(b.whatsapp ?? '').trim(),
    String(b.email ?? '').trim(),
    String(b.address ?? '').trim(),
    String(b.instagram_url ?? '').trim(),
    String(b.instagram_handle ?? '').trim(),
    String(b.facebook_url ?? '').trim(),
    String(b.tiktok_url ?? '').trim(),
    String(b.footer_description ?? '').trim(),
    String(b.terms_content ?? '').trim(),
    String(b.privacy_content ?? '').trim(),
    String(b.cancellation_general_content ?? '').trim()
  );
  res.json({ ok: true });
});

// =============================================================================
// VITE MIDDLEWARE (DEV) / FICHIERS STATIQUES (PROD)
// =============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AL TOUGHA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
