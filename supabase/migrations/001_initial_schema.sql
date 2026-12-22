-- =============================================================================
-- Migration 001 : Schéma relationnel complet AL TOUGHA (PostgreSQL / Supabase)
-- =============================================================================
-- Note : Ce fichier est versionné pour déploiement ultérieur sur Supabase.
-- Ne pas exécuter en production sans validation préalable.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profils administrateurs et utilisateurs
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'editor', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Paramètres généraux du site
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  agency_name TEXT NOT NULL DEFAULT 'AL TOUGHA',
  logo_url TEXT,
  tagline TEXT,
  top_bar_departures TEXT,
  top_bar_destinations TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  instagram_url TEXT,
  instagram_handle TEXT,
  facebook_url TEXT,
  tiktok_url TEXT,
  footer_description TEXT,
  terms_content TEXT,
  privacy_content TEXT,
  cancellation_general_content TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Paramètres et sections de la page d'accueil
CREATE TABLE IF NOT EXISTS homepage_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hero_badge TEXT NOT NULL,
  hero_title_line1 TEXT NOT NULL,
  hero_title_highlight TEXT NOT NULL,
  hero_title_line2 TEXT NOT NULL,
  hero_description TEXT NOT NULL,
  hero_primary_cta_label TEXT NOT NULL,
  hero_secondary_cta_label TEXT NOT NULL,
  stats_json JSONB NOT NULL DEFAULT '[]'::jsonb,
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
  why_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  team_kicker TEXT NOT NULL,
  team_title TEXT NOT NULL,
  team_subtitle TEXT NOT NULL,
  pillars_title TEXT NOT NULL,
  pillars_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  testimonials_title TEXT NOT NULL,
  testimonials_subtitle TEXT NOT NULL,
  instagram_title TEXT NOT NULL,
  instagram_subtitle TEXT NOT NULL,
  faq_kicker TEXT NOT NULL,
  faq_title TEXT NOT NULL,
  faq_subtitle TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id SERIAL PRIMARY KEY,
  section_key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 4. Catégories de voyages
CREATE TABLE IF NOT EXISTS trip_categories (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Voyages / Séjours
CREATE TABLE IF NOT EXISTS trips (
  id SERIAL PRIMARY KEY,
  category_id INTEGER REFERENCES trip_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  destination TEXT NOT NULL,
  region TEXT,
  itinerary_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  duration_label TEXT NOT NULL,
  participants_range TEXT NOT NULL,
  departure_cities TEXT NOT NULL,
  promo_banner_text TEXT,
  base_price INTEGER NOT NULL,
  old_price INTEGER,
  offer_valid_until DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_weekly BOOLEAN NOT NULL DEFAULT FALSE,
  is_special_offer BOOLEAN NOT NULL DEFAULT FALSE,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT,
  seo_description TEXT,
  cancellation_policy TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Images, Départs, Formules, Programme, Points forts, Inclus/Exclus, Blocs de contenu
CREATE TABLE IF NOT EXISTS trip_images (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  url_thumb TEXT NOT NULL,
  url_card TEXT NOT NULL,
  url_large TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_departures (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  departure_date DATE,
  label TEXT NOT NULL,
  seats_info TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_packages (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL,
  old_price INTEGER,
  included_services TEXT,
  conditions TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_itinerary_days (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  activities JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS trip_highlights (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_inclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_exclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trip_sections (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  block_type TEXT NOT NULL CHECK (block_type IN ('text', 'image_text', 'gallery', 'highlights', 'faq', 'info')),
  title TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 7. Réservations et demandes sur-mesure (avec instantané tarifaire immuable)
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
  package_id INTEGER REFERENCES trip_packages(id) ON DELETE SET NULL,
  trip_title_snapshot TEXT NOT NULL,
  package_name_snapshot TEXT,
  reference_price_snapshot INTEGER NOT NULL DEFAULT 0,
  departure_label TEXT,
  participants_count INTEGER NOT NULL DEFAULT 1,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  customer_notes TEXT,
  internal_notes TEXT,
  status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle', 'en_cours', 'confirmee', 'refusee', 'annulee')),
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'devis_prive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Témoignages, Équipe, FAQ, Galerie Instagram
CREATE TABLE IF NOT EXISTS testimonials (
  id SERIAL PRIMARY KEY,
  author_name TEXT NOT NULL,
  author_city TEXT,
  trip_title TEXT,
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  published_date TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_members (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  photo_url TEXT,
  instagram_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS instagram_posts (
  id SERIAL PRIMARY KEY,
  image_url TEXT NOT NULL,
  caption TEXT,
  post_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

-- =============================================================================
-- Politiques RLS (Row Level Security)
-- =============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;

CREATE POLICY "Lecture publique des voyages publiés" ON trips
  FOR SELECT USING (status = 'published' OR is_admin());

CREATE POLICY "Gestion admin des voyages" ON trips
  FOR ALL USING (is_admin());

CREATE POLICY "Création publique des demandes de réservation" ON bookings
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Lecture et gestion admin des réservations" ON bookings
  FOR ALL USING (is_admin());
