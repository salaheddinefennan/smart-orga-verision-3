import 'dotenv/config';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

const HAS_SUPABASE_CONFIG = Boolean(
  (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim() &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = HAS_SUPABASE_CONFIG
  ? path.join(os.tmpdir(), 'al_tougha_uploads')
  : path.join(DATA_DIR, 'uploads');

let sqliteInstance: DatabaseSync | null = null;

if (!HAS_SUPABASE_CONFIG) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  const req = createRequire(import.meta.url);
  const { DatabaseSync: SqliteDatabaseSync } = req('node:sqlite') as typeof import('node:sqlite');
  sqliteInstance = new SqliteDatabaseSync(path.join(DATA_DIR, 'al_tougha.db'));
  sqliteInstance.exec('PRAGMA foreign_keys = ON;');
  sqliteInstance.exec('PRAGMA journal_mode = WAL;');
}

export const db: DatabaseSync = new Proxy({} as DatabaseSync, {
  get(_target, prop) {
    if (!sqliteInstance) {
      throw new Error('SQLite local est désactivé lorsque Supabase est configuré.');
    }
    const value = Reflect.get(sqliteInstance, prop, sqliteInstance);
    return typeof value === 'function' ? value.bind(sqliteInstance) : value;
  },
});

export function getUploadDir(): string {
  return UPLOAD_DIR;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      agency_name TEXT NOT NULL DEFAULT 'SMART ORGA',
      logo_url TEXT NOT NULL DEFAULT '',
      tagline TEXT NOT NULL DEFAULT 'Voyages organisés, excursions et séjours sur-mesure',
      top_bar_departures TEXT NOT NULL DEFAULT 'Départs organisés depuis plusieurs villes',
      top_bar_destinations TEXT NOT NULL DEFAULT 'Maroc : Désert, Plages, Montagnes & Cités Impériales',
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      instagram_handle TEXT NOT NULL DEFAULT '@smart_orga',
      facebook_url TEXT NOT NULL DEFAULT '',
      tiktok_url TEXT NOT NULL DEFAULT '',
      footer_description TEXT NOT NULL DEFAULT 'Agence de voyages spécialisée dans les circuits organisés en groupe, les escapades authentiques et les séjours privatisés sur-mesure.',
      terms_content TEXT NOT NULL DEFAULT 'Les conditions générales de SMART ORGA encadrent chaque séjour organisé, les modalités d''inscription, le transport touristique et l''hébergement.',
      privacy_content TEXT NOT NULL DEFAULT 'Les données saisies dans nos formulaires de demande de réservation sont utilisées exclusivement pour traiter votre dossier de voyage.',
      cancellation_general_content TEXT NOT NULL DEFAULT 'Toute demande d''annulation doit être signalée par écrit à notre équipe selon le barème indiqué sur la fiche de chaque séjour.',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homepage_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hero_badge TEXT NOT NULL,
      hero_title_line1 TEXT NOT NULL,
      hero_title_highlight TEXT NOT NULL,
      hero_title_line2 TEXT NOT NULL,
      hero_description TEXT NOT NULL,
      hero_primary_cta_label TEXT NOT NULL,
      hero_secondary_cta_label TEXT NOT NULL,
      mobile_hero_image_url TEXT NOT NULL DEFAULT '',
      stats_json TEXT NOT NULL DEFAULT '[]',
      featured_kicker TEXT NOT NULL,
      featured_title TEXT NOT NULL,
      featured_subtitle TEXT NOT NULL,
      weekly_title TEXT NOT NULL,
      weekly_subtitle TEXT NOT NULL,
      category_showcase_id INTEGER,
      special_offers_title TEXT NOT NULL,
      special_offers_subtitle TEXT NOT NULL,
      private_badge TEXT NOT NULL,
      private_title TEXT NOT NULL,
      private_description TEXT NOT NULL,
      private_cta_label TEXT NOT NULL,
      why_kicker TEXT NOT NULL,
      why_title TEXT NOT NULL,
      why_subtitle TEXT NOT NULL,
      why_items_json TEXT NOT NULL DEFAULT '[]',
      team_kicker TEXT NOT NULL,
      team_title TEXT NOT NULL,
      team_subtitle TEXT NOT NULL,
      pillars_title TEXT NOT NULL,
      pillars_json TEXT NOT NULL DEFAULT '[]',
      testimonials_badge TEXT NOT NULL,
      testimonials_title TEXT NOT NULL,
      testimonials_subtitle TEXT NOT NULL,
      instagram_title TEXT NOT NULL,
      instagram_subtitle TEXT NOT NULL,
      faq_kicker TEXT NOT NULL,
      faq_title TEXT NOT NULL,
      faq_subtitle TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homepage_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_key TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      is_visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER REFERENCES trip_categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      destination TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT '',
      itinerary_steps_json TEXT NOT NULL DEFAULT '[]',
      duration_label TEXT NOT NULL,
      participants_range TEXT NOT NULL,
      departure_cities TEXT NOT NULL,
      promo_banner_text TEXT NOT NULL DEFAULT '',
      base_price INTEGER NOT NULL,
      old_price INTEGER,
      offer_valid_until TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_weekly INTEGER NOT NULL DEFAULT 0,
      is_special_offer INTEGER NOT NULL DEFAULT 0,
      is_popular INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      cancellation_policy TEXT NOT NULL DEFAULT '',
      program_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trip_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      url_thumb TEXT NOT NULL,
      url_card TEXT NOT NULL,
      url_large TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_departures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      departure_date TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL,
      seats_info TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL,
      old_price INTEGER,
      included_services TEXT NOT NULL DEFAULT '',
      conditions TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_itinerary_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      day_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      activities_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS trip_highlights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_inclusions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_exclusions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trip_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      block_type TEXT NOT NULL CHECK (block_type IN ('text', 'image_text', 'gallery', 'highlights', 'faq', 'info')),
      title TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      is_visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
      package_id INTEGER REFERENCES trip_packages(id) ON DELETE SET NULL,
      trip_title_snapshot TEXT NOT NULL,
      package_name_snapshot TEXT NOT NULL DEFAULT '',
      reference_price_snapshot INTEGER NOT NULL DEFAULT 0,
      departure_label TEXT NOT NULL DEFAULT '',
      participants_count INTEGER NOT NULL DEFAULT 1,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_notes TEXT NOT NULL DEFAULT '',
      internal_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle', 'en_cours', 'confirmee', 'refusee', 'annulee')),
      source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'devis_prive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_city TEXT NOT NULL DEFAULT '',
      trip_title TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '',
      published_date TEXT NOT NULL DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      bio TEXT NOT NULL,
      full_bio TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS instagram_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      post_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1
    );
  `);

  const teamColumns = db.prepare('PRAGMA table_info(team_members)').all() as Array<{ name: string }>;
  if (!teamColumns.some((col) => col.name === 'full_bio')) {
    db.exec("ALTER TABLE team_members ADD COLUMN full_bio TEXT NOT NULL DEFAULT ''");
  }

  const homepageColumns = db
    .prepare('PRAGMA table_info(homepage_settings)')
    .all() as Array<{ name: string }>;
  if (!homepageColumns.some((col) => col.name === 'mobile_hero_image_url')) {
    db.exec("ALTER TABLE homepage_settings ADD COLUMN mobile_hero_image_url TEXT NOT NULL DEFAULT ''");
  }

  const testimonialColumns = db
    .prepare('PRAGMA table_info(testimonials)')
    .all() as Array<{ name: string }>;
  if (!testimonialColumns.some((col) => col.name === 'photo_url')) {
    db.exec("ALTER TABLE testimonials ADD COLUMN photo_url TEXT NOT NULL DEFAULT ''");
  }

  const tripColumns = db.prepare('PRAGMA table_info(trips)').all() as Array<{ name: string }>;
  if (!tripColumns.some((col) => col.name === 'departure_mode')) {
    db.exec("ALTER TABLE trips ADD COLUMN departure_mode TEXT DEFAULT NULL");
  }
  if (!tripColumns.some((col) => col.name === 'recurrence_days_json')) {
    db.exec("ALTER TABLE trips ADD COLUMN recurrence_days_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!tripColumns.some((col) => col.name === 'recurrence_start')) {
    db.exec("ALTER TABLE trips ADD COLUMN recurrence_start TEXT NOT NULL DEFAULT ''");
  }
  if (!tripColumns.some((col) => col.name === 'recurrence_end')) {
    db.exec("ALTER TABLE trips ADD COLUMN recurrence_end TEXT NOT NULL DEFAULT ''");
  }
  if (!tripColumns.some((col) => col.name === 'program_text')) {
    db.exec("ALTER TABLE trips ADD COLUMN program_text TEXT NOT NULL DEFAULT ''");
  }

  seedInitialData();
}

function seedInitialData(): void {
  const settingsExists = db.prepare('SELECT COUNT(*) as c FROM site_settings').get() as { c: number };
  if (settingsExists.c === 0) {
    db.prepare(`
      INSERT INTO site_settings (
        id, agency_name, logo_url, tagline,
        top_bar_departures, top_bar_destinations,
        phone, whatsapp, email, address,
        instagram_url, instagram_handle, facebook_url, tiktok_url,
        footer_description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'SMART ORGA',
      '',
      'Voyages organisés, excursions et séjours sur-mesure',
      'Départs organisés chaque semaine',
      'Maroc : Désert, Plages, Montagnes & Cités Impériales',
      '+212 663 400 968',
      '+212 690 060 366',
      'smartorga.travel@gmail.com',
      'Casablanca & Rabat, Maroc',
      '',
      '@smart_orga',
      '',
      '',
      'Agence de voyages spécialisée dans les voyages organisés en groupe, circuits authentiques et séjours privatisés sur-mesure.'
    );
  }

  const sectionsExists = db.prepare('SELECT COUNT(*) as c FROM homepage_sections').get() as { c: number };
  if (sectionsExists.c === 0) {
    const defaultSections = [
      ['hero', 'Section Hero principale', 1, 1],
      ['featured', 'Voyages à la une', 1, 2],
      ['weekly', 'Voyages de la Semaine', 1, 3],
      ['category_showcase', 'Univers mis en avant (Désert & Grand Sud)', 1, 4],
      ['special_offers', 'Offres Spéciales & Bons Plans', 1, 5],
      ['catalog_banner', 'Bandeau Explorer tout le catalogue', 1, 6],
      ['recently_viewed', 'Consultés récemment', 1, 7],
      ['private_trips', 'Voyage Privatisé ou d\'Entreprise', 1, 8],
      ['why_us', 'Pourquoi Choisir SMART ORGA ?', 1, 9],
      ['team', 'Notre Équipe', 1, 10],
      ['pillars', 'Nos 4 Piliers Fondamentaux', 1, 11],
      ['testimonials', 'Avis Clients', 1, 12],
      ['instagram', 'Galerie Instagram', 1, 13],
      ['faq', 'Foire Aux Questions (FAQ)', 1, 14],
    ] as const;

    const insertSec = db.prepare(
      'INSERT INTO homepage_sections (section_key, label, is_visible, sort_order) VALUES (?, ?, ?, ?)'
    );
    for (const row of defaultSections) {
      insertSec.run(...row);
    }
  }

  const catExists = db.prepare('SELECT COUNT(*) as c FROM trip_categories').get() as { c: number };
  if (catExists.c === 0) {
    const categories = [
      ['Nature & Randonnée', 'nature-randonnee', 'Cascades, vallées verdoyantes et sentiers panoramiques.', '/src/assets/images/trip_ouzoud_waterfalls_1797548138560.jpg', 1],
      ['Désert & Aventure', 'desert-aventure', 'Dunes dorées, bivouacs sous les étoiles et traversées en 4x4.', '/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 2],
      ['Plage & Détente', 'plage-detente', 'Lagunes turquoise, littoral atlantique et moments d\'évasion.', '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg', 3],
      ['Montagne & Trekking', 'montagne-trekking', 'Sommets de l\'Atlas, villages berbères et nuits en refuge.', '/src/assets/images/trip_atlas_imlil_1797548140060.jpg', 4],
      ['Camping & Bivouac', 'camping-bivouac', 'Expériences en plein air, feux de camp et soirées conviviales.', '/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 5],
      ['Culture & Patrimoine', 'culture-patrimoine', 'Kasbahs historiques, médinas bleues et artisanat local.', '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg', 6],
    ] as const;

    const insertCat = db.prepare(
      'INSERT INTO trip_categories (title, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)'
    );
    for (const c of categories) {
      insertCat.run(...c);
    }
  }

  const homeExists = db.prepare('SELECT COUNT(*) as c FROM homepage_settings').get() as { c: number };
  if (homeExists.c === 0) {
    const desertCat = db.prepare("SELECT id FROM trip_categories WHERE slug = 'desert-aventure'").get() as { id: number } | undefined;

    db.prepare(`
      INSERT INTO homepage_settings (
        id, hero_badge, hero_title_line1, hero_title_highlight, hero_title_line2,
        hero_description, hero_primary_cta_label, hero_secondary_cta_label, stats_json,
        featured_kicker, featured_title, featured_subtitle,
        weekly_title, weekly_subtitle, category_showcase_id,
        special_offers_title, special_offers_subtitle,
        private_badge, private_title, private_description, private_cta_label,
        why_kicker, why_title, why_subtitle, why_items_json,
        team_kicker, team_title, team_subtitle,
        pillars_title, pillars_json,
        testimonials_badge, testimonials_title, testimonials_subtitle,
        instagram_title, instagram_subtitle,
        faq_kicker, faq_title, faq_subtitle
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'VOYAGEZ EN TOUTE QUIÉTUDE',
      'Voyagez en groupe et créez des souvenirs',
      'avec Smart Orga',
      ', pensés pour vous.',
      'Découvrez des voyages organisés à travers le Maroc : désert, montagnes, plages, villes impériales et aventures inoubliables. Formules clé en main avec transport touristique et hébergement de charme.',
      'Découvrir nos séjours',
      'Voyages Populaires',
      JSON.stringify([
        { value: '4 500+', label: 'Voyageurs ravis', tone: 'blue' },
        { value: '4.9 / 5', label: 'Avis vérifiés', tone: 'emerald' },
        { value: '100%', label: 'Authentique Maroc', tone: 'amber' }
      ]),
      'SÉLECTION À LA UNE',
      'Voyages à la une',
      'Une sélection de nos séjours phares, plébiscités pour leurs itinéraires d\'exception et leur excellent rapport qualité-prix.',
      'Voyages de la Semaine',
      'Départs chaque vendredi vers nos destinations phares.',
      desertCat?.id ?? 2,
      'Offres Spéciales & Bons Plans',
      'Profitez de nos meilleurs tarifs et promotions du moment.',
      'VOYAGE PRIVATISÉ OU D\'ENTREPRISE',
      'Vous souhaitez privatiser un séjour ou créer un itinéraire sur-mesure ?',
      'Idéal pour les groupes d\'amis, anniversaires, comités d\'entreprise (CE) et team-buildings. Itinéraire, dates et budget 100% personnalisables.',
      'Demander un devis sur-mesure',
      'L\'EXCELLENCE DU VOYAGE ORGANISÉ',
      'Pourquoi Choisir SMART ORGA pour votre Aventure ?',
      'Nous sélectionnons avec rigueur les meilleurs itinéraires pour vous offrir une expérience authentique, conviviale et sereine.',
      JSON.stringify([
        { title: 'Transport & Hébergement', description: 'Minibus et autocars récents et confortables. Hébergements contrôlés, chambres privatisées et bivouacs de qualité.', color: 'blue' },
        { title: 'Ambiance & Accompagnement', description: 'Une ambiance conviviale et des accompagnateurs passionnés pour vous faire découvrir chaque région visitée.', color: 'emerald' },
        { title: 'Tarifs 100% Transparents', description: 'Tout ce qui est inclus est clairement indiqué à l\'avance. Zéro mauvaise surprise ni frais cachés.', color: 'violet' },
        { title: 'Support WhatsApp 7j/7', description: 'Une équipe réactive à votre écoute pour préparer votre voyage et vous assister avant et pendant le séjour.', color: 'teal' }
      ]),
      'QUI SOMMES-NOUS',
      'L\'Équipe SMART ORGA',
      'Des passionnés dévoués à concevoir vos plus beaux souvenirs de voyage.',
      'Nos 4 Piliers Fondamentaux',
      JSON.stringify([
        { title: 'Authenticité & Racines', description: 'Des rencontres vraies chez l\'habitant, des nuits sous tentes nomades et des repas traditionnels préparés avec soin.', color: 'blue' },
        { title: 'Sécurité & Confort Absolu', description: 'Véhicules touristiques récents et climatisés, chauffeurs professionnels et encadrement rigoureux.', color: 'violet' },
        { title: 'Esprit de Groupe & Bienveillance', description: 'Que vous voyagiez seul(e), en couple ou entre amis, vous êtes immédiatement intégré(e) à un groupe chaleureux.', color: 'rose' },
        { title: 'Écotourisme Responsable', description: 'Soutien direct aux coopératives locales, aux guides régionaux et respect strict des écosystèmes fragiles.', color: 'emerald' }
      ]),
      'AVIS CLIENTS',
      'Ils ont voyagé avec nous',
      'Découvrez les retours d\'expérience de notre communauté de voyageurs.',
      'Instants de Bonheur Capturés',
      'Suivez nos aventures régulières et nos plus beaux panoramas.',
      'TOUT CE QUE VOUS DEVEZ SAVOIR',
      'Foire Aux Questions (FAQ)',
      'Une interrogation sur le déroulement, le transport ou les modalités ? Nous vous répondons en toute transparence.'
    );
  }

  const tripExists = db.prepare('SELECT COUNT(*) as c FROM trips').get() as { c: number };
  if (tripExists.c === 0) {
    const getCatId = (slug: string) =>
      (db.prepare('SELECT id FROM trip_categories WHERE slug = ?').get(slug) as { id: number }).id;

    const demoTrips = [
      {
        category_id: getCatId('desert-aventure'),
        title: 'Voyage de rêve à Merzouga : Luxe, aventure et magie du désert',
        slug: 'voyage-merzouga-luxe-desert',
        short_description: 'Coucher de soleil sur les dunes dorées de l\'Erg Chebbi, safari 4x4 et balade en dromadaire.',
        full_description: 'Vivez la magie absolue du Sahara marocain avec notre séjour organisé à Merzouga, Arfoud et Rissani. Profitez d\'un hébergement confortable en bivouac sous les étoiles, d\'une excursion en 4x4 à travers les dunes, d\'une méharée en dromadaire au coucher du soleil et d\'une ambiance inoubliable autour du feu de camp.',
        destination: 'Merzouga',
        region: 'Désert du Maroc',
        itinerary_steps: ['Merzouga', 'Rissani', 'Arfoud', 'Aïn El Ati'],
        duration_label: '3 jours / 1 nuit',
        participants_range: '1 à 45 personnes',
        departure_cities: 'Casablanca · Rabat',
        promo_banner_text: 'Offre Spéciale Sahara : -310 MAD en formule bus (Contenu de démonstration modifiable)',
        base_price: 990,
        old_price: 1300,
        offer_valid_until: '2027-06-30',
        status: 'published',
        is_featured: 1,
        is_weekly: 1,
        is_special_offer: 1,
        is_popular: 1,
        sort_order: 1,
        cancellation_policy: 'Pour toute annulation effectuée plus de 15 jours avant la date du départ, le remboursement est total (100 %).\nPour toute annulation effectuée entre 7 et 15 jours avant le départ, un remboursement de 50 % du montant versé sera effectué.\nPour toute annulation effectuée moins de 7 jours avant le départ, aucun remboursement ne sera possible.\nEn cas d\'annulation par l\'organisateur, le montant total sera remboursé au participant.',
        images: [
          ['/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 'Dunes dorées de Merzouga et bivouac au coucher du soleil', 1],
          ['/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg', 'Oasis et kasbah sur la route du Tafilalet', 0]
        ],
        departures: [
          ['2027-01-15', 'Chaque vendredi', 'Places disponibles'],
          ['2027-01-22', 'Vendredi 22 janvier 2027', 'Départ garanti']
        ],
        packages: [
          ['Formule Bus Confort (3 jours / 1 nuit)', 'Transport touristique, hébergement hôtel/bivouac, repas inclus au programme et encadrement.', 990, 1300, 'Transport climatisé, bivouac Erg Chebbi, dîner et petit-déjeuner', 'Départ en soirée', 1],
          ['Formule Vol Aller-Retour + Transfert + Hôtel 4★', 'Vol aller-retour, transfert touristique, 1 nuit hôtel 4★, 2 petits déjeuners + déjeuner + dîner.', 2290, 2590, 'Billet d\'avion, transfert privé, hôtel 4★ et bivouac confort', 'Sous réserve de disponibilité aérienne', 0]
        ],
        days: [
          [1, 'Départ vers le Tafilalet & Merzouga', 'Départ en soirée vers Errachidia et la vallée du Ziz avec pauses confort tout au long du trajet.', ['Départ en autocar touristique grand confort', 'Pause panoramique dans la vallée du Ziz']],
          [2, 'Erfoud, Rissani & Dunes de Merzouga', 'Arrivée dans le Tafilalet, visite d\'Erfoud et Rissani, installation et détente, puis départ pour admirer le coucher du soleil sur les dunes de l\'Erg Chebbi suivi d\'une soirée conviviale.', ['Visite de Rissani et Erfoud', 'Méharée en dromadaire dans les dunes', 'Soirée musicale autour du feu de camp']],
          [3, 'Lever du soleil, Aïn El Ati & Retour', 'Lever du soleil sur le désert, petit-déjeuner, arrêt photos à Aïn El Ati et retour progressif vers nos villes de départ.', ['Lever de soleil sur l\'Erg Chebbi', 'Arrêt source Aïn El Ati et retour']]
        ],
        highlights: ['Coucher de soleil sur les dunes dorées', 'Excursion en 4x4 dans le désert', 'Aventure en dromadaire au cœur de Merzouga', 'Nuit en bivouac sous un ciel étoilé'],
        inclusions: ['Transport touristique climatisé', 'Hébergement à l\'hôtel / bivouac selon formule choisie', 'Petits déjeuners et dîner saharien selon programme', 'Accompagnement et encadrement SMART ORGA'],
        exclusions: ['Activités optionnelles (quad, buggy, sandboard)', 'Déjeuners en cours de route et dépenses personnelles']
      },
      {
        category_id: getCatId('montagne-trekking'),
        title: 'Excursion Magique : Marrakech & Imlil – Agafay / Dar El Fallah / Palmeraie',
        slug: 'excursion-marrakech-imlil-agafay',
        short_description: 'Une parenthèse entre les sommets verdoyants du Haut Atlas, les villages berbères d\'Imlil et le désert d\'Agafay.',
        full_description: 'Partez à la découverte des contrastes saisissants de la région de Marrakech : randonnée douce au cœur de la vallée d\'Imlil, déjeuner traditionnel face aux montagnes du Toubkal, ambiance festive à Agafay et balade dans la Palmeraie.',
        destination: 'Marrakech & Imlil',
        region: 'Région de l\'Atlas',
        itinerary_steps: ['Marrakech', 'Imlil', 'Agafay', 'Palmeraie'],
        duration_label: '3 jours / 2 nuits',
        participants_range: '1 à 40 personnes',
        departure_cities: 'Casablanca · Rabat',
        promo_banner_text: 'Réduction immédiate de -200 MAD sur les départs de la semaine',
        base_price: 900,
        old_price: 1100,
        offer_valid_until: '2027-05-30',
        status: 'published',
        is_featured: 1,
        is_weekly: 1,
        is_special_offer: 0,
        is_popular: 1,
        sort_order: 2,
        cancellation_policy: 'Annulation gratuite jusqu\'à 10 jours avant le départ. Entre 5 et 10 jours : 50 % retenus. Moins de 5 jours : aucun remboursement.',
        images: [
          ['/src/assets/images/trip_atlas_imlil_1797548140060.jpg', 'Village berbère d\'Imlil au pied du Haut Atlas', 1],
          ['/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 'Soirée au campement désertique d\'Agafay', 0]
        ],
        departures: [
          ['2027-01-15', 'Chaque vendredi', 'Départ garanti']
        ],
        packages: [
          ['Formule Standard Tout Compris', 'Transport touristique, 2 nuits en hôtel/riad, petits déjeuners et visite guidée d\'Imlil.', 900, 1100, 'Transport, 2 nuits, petits déjeuners et guide montagne', 'Tarif par personne en chambre double/triple', 1],
          ['Formule Confort + Dîner Spectacle Agafay', 'Inclut le dîner spectacle complet sous tente caïdale dans le désert d\'Agafay.', 1250, 1450, 'Tout le programme + soirée spectacle Agafay', 'Option recommandée', 0]
        ],
        days: [
          [1, 'Route vers Marrakech & Installation', 'Départ matinal ou en soirée selon votre ville, arrivée à Marrakech et installation à l\'hébergement suivie d\'une promenade libre à Jemaa El Fna.', ['Installation à l\'hôtel', 'Soirée libre à la médina']],
          [2, 'Vallée d\'Imlil & Désert d\'Agafay', 'Excursion dans les montagnes d\'Imlil avec guide local, déjeuner face aux vallées en terrasses puis coucher de soleil à Agafay.', ['Randonnée panoramique à Imlil', 'Coucher de soleil à Agafay']],
          [3, 'Palmeraie & Retour', 'Matinée détente et activités optionnelles à la Palmeraie avant le trajet retour.', ['Temps libre et souks', 'Retour en fin d\'après-midi']]
        ],
        highlights: ['Panoramas du Haut Atlas à Imlil', 'Soirée inoubliable au désert d\'Agafay', 'Ambiance conviviale en petit groupe'],
        inclusions: ['Transport touristique climatisé', '2 nuits en hôtel sélectionné', 'Petits déjeuners quotidiens', 'Accompagnateur SMART ORGA'],
        exclusions: ['Déjeuners et activités quad/chameau optionnelles']
      },
      {
        category_id: getCatId('nature-randonnee'),
        title: 'Voyage de Ouzoud, Marrakech et Béni Mellal – 3 jours de nature, détente et découverte',
        slug: 'voyage-ouzoud-marrakech-beni-mellal',
        short_description: 'Trois jours rafraîchissants entre les cascades d\'Ouzoud, les sources d\'Aïn Asserdoun et Bin El Ouidane.',
        full_description: 'Évadez-vous au cœur des plus beaux sites naturels du Moyen Atlas : admirez les impressionnantes chutes d\'Ouzoud, embarquez en barque traditionnelle au pied des cascades et profitez du calme enchanteur du lac de Bin El Ouidane.',
        destination: 'Ouzoud & Béni Mellal',
        region: 'Moyen Atlas',
        itinerary_steps: ['Marrakech', 'Ouzoud', 'Béni Mellal', 'Bin El Ouidane'],
        duration_label: '3 jours / 2 nuits',
        participants_range: '1 à 40 personnes',
        departure_cities: 'Rabat · Mohammedia · Casablanca',
        promo_banner_text: 'Tarif Découverte : -100 MAD sur les prochains départs',
        base_price: 650,
        old_price: 750,
        offer_valid_until: '2027-04-30',
        status: 'published',
        is_featured: 1,
        is_weekly: 1,
        is_special_offer: 1,
        is_popular: 1,
        sort_order: 3,
        cancellation_policy: 'Remboursement intégral jusqu\'à 14 jours avant le départ ; 50 % entre 7 et 14 jours.',
        images: [
          ['/src/assets/images/trip_ouzoud_waterfalls_1797548138560.jpg', 'Cascades d\'Ouzoud et bassins turquoise', 1]
        ],
        departures: [
          ['2027-01-15', 'Chaque vendredi', 'Places disponibles']
        ],
        packages: [
          ['Formule Nature & Détente', 'Transport, 2 nuits d\'hébergement et visites accompagnées.', 650, 750, 'Transport, hébergement et encadrement', 'Départ garanti dès 15 participants', 1]
        ],
        days: [
          [1, 'Départ & Marrakech', 'Arrivée et première soirée conviviale.', ['Installation et dîner de bienvenue']],
          [2, 'Les Cascades d\'Ouzoud', 'Journée complète aux cascades avec descente vers les bassins et promenade en barque.', ['Observation des singes magots', 'Balade en barque au pied des chutes']],
          [3, 'Bin El Ouidane & Béni Mellal', 'Passage par le lac de Bin El Ouidane et les jardins d\'Aïn Asserdoun avant le retour.', ['Belvédère de Bin El Ouidane', 'Source d\'Aïn Asserdoun']]
        ],
        highlights: ['Chutes d\'Ouzoud et balade en barque', 'Lac turquoise de Bin El Ouidane', 'Sources d\'Aïn Asserdoun à Béni Mellal'],
        inclusions: ['Transport touristique climatisé', '2 nuits en hôtel 3★', 'Petits déjeuners et accompagnement'],
        exclusions: ['Déjeuners et activités nautiques optionnelles']
      },
      {
        category_id: getCatId('plage-detente'),
        title: 'Dakhla & La Dune Blanche – Entre lagune turquoise et désert atlantique',
        slug: 'dakhla-dune-blanche-lagune',
        short_description: 'Un séjour d\'exception entre la Dune Blanche, l\'Île du Dragon et les plages sauvages du Grand Sud.',
        full_description: 'Découvrez la perle du Sud marocain lors d\'un circuit de 4 jours à Dakhla. Explorez la mythique Dune Blanche en 4x4, naviguez vers l\'Île du Dragon et détendez-vous dans des eaux cristallines uniques au monde.',
        destination: 'Dakhla',
        region: 'Sud du Maroc',
        itinerary_steps: ['Dakhla', 'La Dune Blanche', 'Île du Dragon', 'Porto Rico'],
        duration_label: '4 jours / 3 nuits',
        participants_range: '1 à 30 personnes',
        departure_cities: 'Casablanca · Rabat',
        promo_banner_text: 'Offre Spéciale Grand Sud : -400 MAD sur votre réservation anticipée',
        base_price: 2500,
        old_price: 2900,
        offer_valid_until: '2027-07-31',
        status: 'published',
        is_featured: 1,
        is_weekly: 0,
        is_special_offer: 1,
        is_popular: 1,
        sort_order: 4,
        cancellation_policy: 'Annulation sans frais jusqu\'à 21 jours avant le départ (hors billets aériens nominatifs déjà émis).',
        images: [
          ['/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg', 'La Dune Blanche et la lagune turquoise de Dakhla', 1]
        ],
        departures: [
          ['2027-01-21', 'Jeu 21 janv. 2027', 'Départs programmés chaque mois']
        ],
        packages: [
          ['Formule Lagune & 4x4 (Hors Vol)', 'Transferts locaux, 3 nuits en hôtel/camp éco-lodge, excursions 4x4 à la Dune Blanche et Île du Dragon.', 2500, 2900, '3 nuits, demi-pension, sorties 4x4 et catamaran', 'Vol disponible en option', 1],
          ['Formule Complète avec Vol A/R', 'Inclut le billet d\'avion aller-retour depuis Casablanca, tous transferts et excursions.', 3950, 4350, 'Vol A/R + Formule Lagune complète', 'Places limitées', 0]
        ],
        days: [
          [1, 'Arrivée à Dakhla & Tour de la lagune', 'Accueil, installation et première découverte de la baie au coucher du soleil.', ['Accueil et transfert', 'Installation en hôtel face à la lagune']],
          [2, 'Excursion 4x4 : La Dune Blanche & Source Asmaa', 'Journée aventure en 4x4 vers la Dune Blanche, les sources thermales naturelles et le parc à huîtres.', ['Dune Blanche', 'Source d\'Asmaa et dégustation']],
          [3, 'Île du Dragon & Plage Porto Rico', 'Traversée vers l\'Île du Dragon à marée basse et après-midi sur la plage immaculée de Porto Rico.', ['Observation des flamants roses', 'Baignade à Porto Rico']],
          [4, 'Souk artisanal & Retour', 'Matinée libre pour les souvenirs avant le vol retour.', ['Temps libre', 'Transfert aéroport']]
        ],
        highlights: ['Excursion 4x4 à La Dune Blanche', 'Découverte de l\'Île du Dragon & plages sauvages', 'Ambiance de groupe conviviale'],
        inclusions: ['Hébergement 3 nuits avec petits déjeuners et dîners', 'Excursions 4x4 selon programme', 'Encadrement SMART ORGA'],
        exclusions: ['Dépenses personnelles et sports nautiques (kitesurf)']
      },
      {
        category_id: getCatId('desert-aventure'),
        title: 'Aux Portes du Désert 4 Jours : Merzouga & Ouarzazate – Une aventure inoubliable',
        slug: 'portes-du-desert-merzouga-ouarzazate',
        short_description: 'Le grand circuit classique reliant la Kasbah d\'Aït Benhaddou, les Gorges du Todra et les dunes de Merzouga.',
        full_description: 'Un itinéraire complet de 4 jours à travers les plus spectaculaires vallées du Sud : le col du Tizi n\'Tichka, le ksar classé d\'Aït Benhaddou, la vallée des Roses, les gorges vertigineuses du Todra et les dunes dorées de Merzouga.',
        destination: 'Merzouga & Ouarzazate',
        region: 'Sud du Maroc',
        itinerary_steps: ['Ouarzazate', 'Gorges de Toudgha', 'Erfoud', 'Merzouga'],
        duration_label: '4 jours / 2 nuits',
        participants_range: '1 à 45 personnes',
        departure_cities: 'Rabat · Casablanca',
        promo_banner_text: 'Promotion Circuit Sud : -200 MAD par personne',
        base_price: 1400,
        old_price: 1600,
        offer_valid_until: '2027-06-15',
        status: 'published',
        is_featured: 0,
        is_weekly: 0,
        is_special_offer: 0,
        is_popular: 1,
        sort_order: 5,
        cancellation_policy: 'Remboursement 100 % à plus de 15 jours du départ, 50 % entre 7 et 15 jours.',
        images: [
          ['/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg', 'Ksar d\'Aït Benhaddou et palmeraie à Ouarzazate', 1],
          ['/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 'Dunes de Merzouga au crépuscule', 0]
        ],
        departures: [
          ['2027-01-14', 'Chaque jeudi', 'Départ garanti']
        ],
        packages: [
          ['Formule Circuit Grand Sud (4 jours)', 'Transport, 1 nuit hôtel à Tinghir/Dadès, 1 nuit bivouac à Merzouga, demi-pension.', 1400, 1600, 'Transport, 2 nuits, dîners et petits-déjeuners', 'Départ chaque jeudi soir', 1]
        ],
        days: [
          [1, 'Route vers Ouarzazate & Aït Benhaddou', 'Traversée du Haut Atlas et visite du ksar d\'Aït Benhaddou.', ['Col du Tizi n\'Tichka', 'Visite d\'Aït Benhaddou']],
          [2, 'Gorges du Todra & Arrivée à Merzouga', 'Balade dans les gorges de Toudgha puis route vers le Sahara pour le coucher du soleil.', ['Gorges du Todra', 'Nuit en bivouac à Merzouga']],
          [3, 'Lever du soleil & Vallée du Ziz', 'Réveil face aux dunes, étape à Rissani et vallée du Ziz.', ['Lever de soleil', 'Palmeraie du Ziz']],
          [4, 'Retour vers Casablanca et Rabat', 'Arrivée matinale ou en mi-journée selon l\'itinéraire.', ['Pauses confort sur la route']]
        ],
        highlights: ['Dunes de Merzouga, Erfoud & Rissani', 'Gorges de Toudgha, Tinghir & Kalaat M\'Gouna', 'Ouarzazate, Ksar Aït Ben Haddou'],
        inclusions: ['Transport touristique climatisé', '2 nuits en hôtel et bivouac', 'Petits déjeuners et dîners'],
        exclusions: ['Déjeuners et billets d\'entrée aux studios']
      },
      {
        category_id: getCatId('culture-patrimoine'),
        title: 'Escapade Bleue : Chefchaouen, Akchour & Tétouan – Charme du Rif',
        slug: 'escapade-chefchaouen-akchour-nord',
        short_description: 'Flânez dans les ruelles bleues de Chefchaouen et randonnez jusqu\'aux cascades cristallines d\'Akchour.',
        full_description: 'Une échappée dépaysante dans le Nord du Maroc entre patrimoine andalou, ruelles photogéniques peintes à la chaux bleue et nature préservée au Pont de Dieu et aux cascades d\'Akchour.',
        destination: 'Chefchaouen & Akchour',
        region: 'Nord du Maroc',
        itinerary_steps: ['Chefchaouen', 'Ras El Ma', 'Akchour', 'Tétouan'],
        duration_label: '3 jours / 2 nuits',
        participants_range: '1 à 35 personnes',
        departure_cities: 'Casablanca · Rabat · Tanger',
        promo_banner_text: '',
        base_price: 850,
        old_price: 980,
        offer_valid_until: '',
        status: 'published',
        is_featured: 0,
        is_weekly: 0,
        is_special_offer: 0,
        is_popular: 1,
        sort_order: 6,
        cancellation_policy: 'Remboursement intégral jusqu\'à 12 jours avant le départ.',
        images: [
          ['/src/assets/images/trip_chefchaouen_akchour_1797548138450.jpg', 'Ruelles bleues de la médina de Chefchaouen', 1]
        ],
        departures: [
          ['2027-01-29', 'Week-ends & Jours fériés', 'Places ouvertes']
        ],
        packages: [
          ['Formule Médina & Cascades', 'Transport touristique, 2 nuits en hôtel/riad à Chefchaouen, randonnée accompagnée à Akchour.', 850, 980, 'Transport, 2 nuits et randonnée guidée', 'Idéal pour les amateurs de photo', 1]
        ],
        days: [
          [1, 'Arrivée à Chefchaouen & Coucher de soleil', 'Installation et montée vers la mosquée espagnole pour la vue panoramique.', ['Installation en riad', 'Panorama de la médina']],
          [2, 'Randonnée aux Cascades d\'Akchour', 'Journée nature entre rivières émeraude, Pont de Dieu et cascades.', ['Randonnée Akchour', 'Temps libre en soirée']],
          [3, 'Médina bleue & Retour', 'Découverte de la place Outa El Hammam et retour en fin de journée.', ['Artisanat local', 'Retour']]
        ],
        highlights: ['Médina bleue de Chefchaouen', 'Randonnée aux cascades d\'Akchour', 'Coucher de soleil à Bouzaafar'],
        inclusions: ['Transport climatisé', '2 nuits avec petit-déjeuner', 'Guide local à Akchour'],
        exclusions: ['Déjeuners et dîners']
      }
    ];

    const insertTrip = db.prepare(`
      INSERT INTO trips (
        category_id, title, slug, short_description, full_description,
        destination, region, itinerary_steps_json, duration_label,
        participants_range, departure_cities, promo_banner_text,
        base_price, old_price, offer_valid_until, status,
        is_featured, is_weekly, is_special_offer, is_popular,
        sort_order, seo_title, seo_description, cancellation_policy
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertImg = db.prepare(
      'INSERT INTO trip_images (trip_id, url_thumb, url_card, url_large, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const insertDep = db.prepare(
      'INSERT INTO trip_departures (trip_id, departure_date, label, seats_info, is_active, sort_order) VALUES (?, ?, ?, ?, 1, ?)'
    );
    const insertPkg = db.prepare(
      'INSERT INTO trip_packages (trip_id, name, description, price, old_price, included_services, conditions, is_default, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insertDay = db.prepare(
      'INSERT INTO trip_itinerary_days (trip_id, day_number, title, description, activities_json, image_url) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insertHi = db.prepare('INSERT INTO trip_highlights (trip_id, label, sort_order) VALUES (?, ?, ?)');
    const insertInc = db.prepare('INSERT INTO trip_inclusions (trip_id, label, sort_order) VALUES (?, ?, ?)');
    const insertExc = db.prepare('INSERT INTO trip_exclusions (trip_id, label, sort_order) VALUES (?, ?, ?)');
    const insertTripSec = db.prepare(
      'INSERT INTO trip_sections (trip_id, block_type, title, payload_json, is_visible, sort_order) VALUES (?, ?, ?, ?, 1, ?)'
    );

    for (const t of demoTrips) {
      const info = insertTrip.run(
        t.category_id,
        t.title,
        t.slug,
        t.short_description,
        t.full_description,
        t.destination,
        t.region,
        JSON.stringify(t.itinerary_steps),
        t.duration_label,
        t.participants_range,
        t.departure_cities,
        t.promo_banner_text,
        t.base_price,
        t.old_price,
        t.offer_valid_until,
        t.status,
        t.is_featured,
        t.is_weekly,
        t.is_special_offer,
        t.is_popular,
        t.sort_order,
        `${t.title} — SMART ORGA`,
        t.short_description,
        t.cancellation_policy
      );
      const tripId = Number(info.lastInsertRowid);

      t.images.forEach(([url, alt, isPrimary], idx) => {
        insertImg.run(tripId, url, url, url, alt, isPrimary, idx);
      });
      t.departures.forEach(([date, label, seats], idx) => {
        insertDep.run(tripId, date, label, seats, idx);
      });
      t.packages.forEach(([name, desc, price, oldP, services, cond, isDef], idx) => {
        insertPkg.run(tripId, name, desc, price, oldP, services, cond, isDef, idx);
      });
      t.days.forEach(([dayNum, title, desc, acts]) => {
        insertDay.run(tripId, Number(dayNum), String(title), String(desc), JSON.stringify(acts), '');
      });
      t.highlights.forEach((h, idx) => insertHi.run(tripId, h, idx));
      t.inclusions.forEach((inc, idx) => insertInc.run(tripId, inc, idx));
      t.exclusions.forEach((exc, idx) => insertExc.run(tripId, exc, idx));

      if (t.sort_order === 1) {
        insertTripSec.run(
          tripId,
          'info',
          'Conseils pratiques pour votre séjour',
          JSON.stringify({
            text: 'Prévoyez des vêtements chauds pour la soirée dans le désert ainsi que des lunettes de soleil et de la crème solaire pour les excursions en journée.'
          }),
          1
        );
      }
    }
  }

  const teamExists = db.prepare('SELECT COUNT(*) as c FROM team_members').get() as { c: number };
  if (teamExists.c === 0) {
    const members = [
      ['Équipe Direction SMART ORGA', 'Fondateur & Organisateur', 'Passionné par le voyage et la découverte, le fondateur coordonne l\'ensemble des circuits et veille à chaque détail pour garantir des séjours mémorables.', '', '', 1],
      ['Responsable Expérience Voyageurs', 'Co-fondatrice & Expérience Voyageurs', 'Dévouée au bien-être de chaque participant avant et pendant le séjour, elle sélectionne avec soin nos hébergements partenaires et étapes gourmandes.', '', '', 2],
      ['Pôle Création & Photographie', 'Graphiste & Photographe', 'En charge de l\'identité visuelle et de la capture des plus beaux instants de nos aventures en groupe.', '', '', 3],
      ['Pôle Animation & Accompagnement', 'Accompagnateur & Guide de Groupe', 'Dynamique et attentif, notre pôle animation veille à instaurer une ambiance chaleureuse et fédératrice tout au long du voyage.', '', '', 4],
    ] as const;

    const insertTeam = db.prepare(
      'INSERT INTO team_members (name, role, bio, photo_url, instagram_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
    );
    for (const m of members) {
      insertTeam.run(...m);
    }
  }

  const testExists = db.prepare('SELECT COUNT(*) as c FROM testimonials').get() as { c: number };
  if (testExists.c === 0) {
    const testimonials = [
      ['Halima G.', 'El Jadida', 'Chefchaouen & Cascades d\'Akchour', 5, 'Une organisation remarquable du début à la fin ! L\'ambiance dans le groupe était formidable et nos accompagnateurs ont été aux petits soins à chaque étape.', '22 oct. 2026', 1, 1, 1],
      ['Youssef B.', 'Casablanca', 'Voyage de rêve à Merzouga', 5, 'Le coucher de soleil sur les dunes de l\'Erg Chebbi et la soirée autour du feu au bivouac resteront gravés dans ma mémoire. Tout était conforme au programme.', '14 nov. 2026', 1, 1, 2],
      ['Salma K.', 'Rabat', 'Excursion Magique : Marrakech & Imlil', 5, 'J\'ai voyagé seule et je me suis sentie intégrée dès la première heure. Transport très confortable et super rapport qualité-prix.', '03 déc. 2026', 1, 1, 3],
      ['Karim M.', 'Tanger', 'Dakhla & La Dune Blanche', 5, 'Une équipe professionnelle et réactive sur WhatsApp. La lagune de Dakhla et l\'excursion en 4x4 étaient tout simplement magiques.', '10 déc. 2026', 1, 1, 4],
    ] as const;

    const insertTest = db.prepare(
      'INSERT INTO testimonials (author_name, author_city, trip_title, rating, comment, published_date, is_verified, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const t of testimonials) {
      insertTest.run(...t);
    }
  }

  const faqExists = db.prepare('SELECT COUNT(*) as c FROM faqs').get() as { c: number };
  if (faqExists.c === 0) {
    const faqs = [
      ['Comment réserver un séjour avec SMART ORGA ?', 'Pour réserver, consultez nos voyages et leurs programmes détaillés sur notre site. Une fois votre séjour et votre formule choisis, remplissez le formulaire de demande de réservation sur la page du séjour ou contactez-nous directement via WhatsApp. Notre équipe vous recontactera rapidement pour finaliser votre inscription.', 1],
      ['Quelles sont les villes de départ disponibles ?', 'Nos départs organisés couvrent principalement Casablanca, Rabat et les axes mentionnés sur chaque fiche voyage. Pour les groupes privés, nous organisons des départs depuis la ville de votre choix.', 2],
      ['Puis-je voyager seul(e) avec SMART ORGA ?', 'Oui, tout à fait ! De nombreux voyageurs rejoignent nos départs en solo. Nos accompagnateurs favorisent une ambiance conviviale et bienveillante dès le départ.', 3],
      ['Une demande de réservation en ligne confirme-t-elle immédiatement ma place ?', 'La demande en ligne est une pré-réservation gratuite sans paiement immédiat. Un conseiller SMART ORGA vérifie la disponibilité de la date et de la formule puis valide définitivement votre place avec vous.', 4],
      ['Organisez-vous des voyages privés ou d\'entreprise (Team Building) ?', 'Oui, nous concevons des séjours 100 % sur-mesure pour les entreprises, comités d\'entreprise, groupes d\'amis et familles. Utilisez la page « Voyage Privé » pour nous transmettre votre besoin.', 5],
    ] as const;

    const insertFaq = db.prepare(
      'INSERT INTO faqs (question, answer, sort_order, is_published) VALUES (?, ?, ?, 1)'
    );
    for (const f of faqs) {
      insertFaq.run(...f);
    }
  }

  const igExists = db.prepare('SELECT COUNT(*) as c FROM instagram_posts').get() as { c: number };
  if (igExists.c === 0) {
    const posts = [
      ['/src/assets/images/hero_merzouga_desert_1797548137098.jpg', 'Coucher de soleil à Merzouga', '', 1],
      ['/src/assets/images/trip_chefchaouen_akchour_1797548138450.jpg', 'Les ruelles bleues de Chefchaouen', '', 2],
      ['/src/assets/images/trip_ouzoud_waterfalls_1797548138560.jpg', 'Fraîcheur aux cascades d\'Ouzoud', '', 3],
      ['/src/assets/images/trip_atlas_imlil_1797548140060.jpg', 'Randonnée dans la vallée d\'Imlil', '', 4],
      ['/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg', 'Lagune turquoise de Dakhla', '', 5],
      ['/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg', 'Kasbah d\'Aït Benhaddou au soleil couchant', '', 6],
    ] as const;

    const insertIg = db.prepare(
      'INSERT INTO instagram_posts (image_url, caption, post_url, sort_order, is_published) VALUES (?, ?, ?, ?, 1)'
    );
    for (const p of posts) {
      insertIg.run(...p);
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS custom_homepage_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL CHECK (length(trim(title)) >= 1),
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_custom_sections_active_order
      ON custom_homepage_sections (is_active, sort_order, id);

    CREATE TABLE IF NOT EXISTS custom_homepage_section_trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_id INTEGER NOT NULL REFERENCES custom_homepage_sections(id) ON DELETE CASCADE,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (section_id, trip_id)
    );

    CREATE INDEX IF NOT EXISTS idx_custom_section_trips_section_order
      ON custom_homepage_section_trips (section_id, sort_order, id);

    CREATE INDEX IF NOT EXISTS idx_custom_section_trips_trip
      ON custom_homepage_section_trips (trip_id);
  `);

  const customSectionsExists = db
    .prepare('SELECT COUNT(*) as c FROM custom_homepage_sections')
    .get() as { c: number };
  if (customSectionsExists.c === 0) {
    const hs = db
      .prepare(
        'SELECT weekly_title, weekly_subtitle, category_showcase_id, special_offers_title, special_offers_subtitle FROM homepage_settings WHERE id = 1'
      )
      .get() as
      | {
          weekly_title?: string;
          weekly_subtitle?: string;
          category_showcase_id?: number | null;
          special_offers_title?: string;
          special_offers_subtitle?: string;
        }
      | undefined;

    const insertSec = db.prepare(
      'INSERT INTO custom_homepage_sections (title, description, sort_order, is_active) VALUES (?, ?, ?, 1)'
    );
    const insertLink = db.prepare(
      'INSERT OR IGNORE INTO custom_homepage_section_trips (section_id, trip_id, sort_order) VALUES (?, ?, ?)'
    );

    // 1. Voyages de la Semaine
    const weeklyTitle = String(hs?.weekly_title ?? '').trim() || 'Voyages de la Semaine';
    const weeklyDesc = String(hs?.weekly_subtitle ?? '');
    const weeklyRes = insertSec.run(weeklyTitle, weeklyDesc, 1);
    const weeklyId = Number(weeklyRes.lastInsertRowid);
    const weeklyTrips = db
      .prepare("SELECT id FROM trips WHERE status = 'published' AND is_weekly = 1 ORDER BY sort_order ASC, id DESC")
      .all() as Array<{ id: number }>;
    weeklyTrips.forEach((t, idx) => insertLink.run(weeklyId, t.id, idx + 1));

    // 2. Catégorie mise en avant (ex : Désert & Aventure)
    let showcaseCat: { id: number; title: string; description: string } | undefined;
    if (hs?.category_showcase_id != null) {
      showcaseCat = db
        .prepare('SELECT id, title, description FROM trip_categories WHERE id = ? AND is_active = 1 LIMIT 1')
        .get(hs.category_showcase_id) as { id: number; title: string; description: string } | undefined;
    }
    if (!showcaseCat) {
      showcaseCat = db
        .prepare('SELECT id, title, description FROM trip_categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 1 OFFSET 1')
        .get() as { id: number; title: string; description: string } | undefined;
    }
    if (!showcaseCat) {
      showcaseCat = db
        .prepare('SELECT id, title, description FROM trip_categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 1')
        .get() as { id: number; title: string; description: string } | undefined;
    }
    if (showcaseCat) {
      const scRes = insertSec.run(showcaseCat.title, String(showcaseCat.description ?? ''), 2);
      const scId = Number(scRes.lastInsertRowid);
      const scTrips = db
        .prepare("SELECT id FROM trips WHERE status = 'published' AND category_id = ? ORDER BY sort_order ASC, id DESC")
        .all(showcaseCat.id) as Array<{ id: number }>;
      scTrips.forEach((t, idx) => insertLink.run(scId, t.id, idx + 1));
    }

    // 3. Offres Spéciales & Bons Plans
    const offersTitle = String(hs?.special_offers_title ?? '').trim() || 'Offres Spéciales & Bons Plans';
    const offersDesc = String(hs?.special_offers_subtitle ?? '');
    const offersRes = insertSec.run(offersTitle, offersDesc, 3);
    const offersId = Number(offersRes.lastInsertRowid);
    const offersTrips = db
      .prepare("SELECT id FROM trips WHERE status = 'published' AND is_special_offer = 1 ORDER BY sort_order ASC, id DESC")
      .all() as Array<{ id: number }>;
    offersTrips.forEach((t, idx) => insertLink.run(offersId, t.id, idx + 1));
  }
}
