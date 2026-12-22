-- =============================================================================
-- Migration 001 : Schéma relationnel complet AL TOUGHA (PostgreSQL / Supabase)
-- =============================================================================
-- Non destructif (IF NOT EXISTS). Ne pas exécuter en production sans validation.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Fonction générique pour maintenir updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Profils administrateurs et utilisateurs (liés à Supabase Auth)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'editor', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Création automatique d'un profil (rôle 'user') à l'inscription dans auth.users.
-- Aucun e-mail administrateur n'est codé en dur : la promotion 'admin' se fait
-- explicitement via SQL après création de votre compte dans Supabase Auth.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Paramètres généraux du site
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  agency_name TEXT NOT NULL DEFAULT 'AL TOUGHA',
  logo_url TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  top_bar_departures TEXT NOT NULL DEFAULT '',
  top_bar_destinations TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  instagram_handle TEXT NOT NULL DEFAULT '@al_tougha',
  facebook_url TEXT NOT NULL DEFAULT '',
  tiktok_url TEXT NOT NULL DEFAULT '',
  footer_description TEXT NOT NULL DEFAULT '',
  terms_content TEXT NOT NULL DEFAULT '',
  privacy_content TEXT NOT NULL DEFAULT '',
  cancellation_general_content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Paramètres et sections de la page d'accueil
CREATE TABLE IF NOT EXISTS homepage_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hero_badge TEXT NOT NULL DEFAULT '',
  hero_title_line1 TEXT NOT NULL DEFAULT '',
  hero_title_highlight TEXT NOT NULL DEFAULT '',
  hero_title_line2 TEXT NOT NULL DEFAULT '',
  hero_description TEXT NOT NULL DEFAULT '',
  hero_primary_cta_label TEXT NOT NULL DEFAULT '',
  hero_secondary_cta_label TEXT NOT NULL DEFAULT '',
  stats_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured_kicker TEXT NOT NULL DEFAULT '',
  featured_title TEXT NOT NULL DEFAULT '',
  featured_subtitle TEXT NOT NULL DEFAULT '',
  weekly_title TEXT NOT NULL DEFAULT '',
  weekly_subtitle TEXT NOT NULL DEFAULT '',
  category_showcase_id INTEGER,
  special_offers_title TEXT NOT NULL DEFAULT '',
  special_offers_subtitle TEXT NOT NULL DEFAULT '',
  private_badge TEXT NOT NULL DEFAULT '',
  private_title TEXT NOT NULL DEFAULT '',
  private_description TEXT NOT NULL DEFAULT '',
  private_cta_label TEXT NOT NULL DEFAULT '',
  why_kicker TEXT NOT NULL DEFAULT '',
  why_title TEXT NOT NULL DEFAULT '',
  why_subtitle TEXT NOT NULL DEFAULT '',
  why_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  team_kicker TEXT NOT NULL DEFAULT '',
  team_title TEXT NOT NULL DEFAULT '',
  team_subtitle TEXT NOT NULL DEFAULT '',
  pillars_title TEXT NOT NULL DEFAULT '',
  pillars_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  testimonials_badge TEXT NOT NULL DEFAULT '',
  testimonials_title TEXT NOT NULL DEFAULT '',
  testimonials_subtitle TEXT NOT NULL DEFAULT '',
  instagram_title TEXT NOT NULL DEFAULT '',
  instagram_subtitle TEXT NOT NULL DEFAULT '',
  faq_kicker TEXT NOT NULL DEFAULT '',
  faq_title TEXT NOT NULL DEFAULT '',
  faq_subtitle TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Assurer la présence des colonnes ajoutées sur une base existante
ALTER TABLE homepage_settings ADD COLUMN IF NOT EXISTS featured_kicker TEXT NOT NULL DEFAULT '';
ALTER TABLE homepage_settings ADD COLUMN IF NOT EXISTS testimonials_badge TEXT NOT NULL DEFAULT '';

DROP TRIGGER IF EXISTS trg_homepage_settings_updated_at ON homepage_settings;
CREATE TRIGGER trg_homepage_settings_updated_at
  BEFORE UPDATE ON homepage_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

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
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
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
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  destination TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  itinerary_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  duration_label TEXT NOT NULL DEFAULT '',
  participants_range TEXT NOT NULL DEFAULT '',
  departure_cities TEXT NOT NULL DEFAULT '',
  promo_banner_text TEXT NOT NULL DEFAULT '',
  base_price INTEGER NOT NULL DEFAULT 0,
  old_price INTEGER,
  offer_valid_until DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_weekly BOOLEAN NOT NULL DEFAULT FALSE,
  is_special_offer BOOLEAN NOT NULL DEFAULT FALSE,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  cancellation_policy TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trips_status_sort ON trips (status, sort_order);
CREATE INDEX IF NOT EXISTS idx_trips_category_id ON trips (category_id);

DROP TRIGGER IF EXISTS trg_trips_updated_at ON trips;
CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON trips
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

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
CREATE INDEX IF NOT EXISTS idx_trip_images_trip ON trip_images (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_departures (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  departure_date DATE,
  label TEXT NOT NULL,
  seats_info TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_departures_trip ON trip_departures (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_packages (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  old_price INTEGER,
  included_services TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_packages_trip ON trip_packages (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_itinerary_days (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  activities JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_trip_days_trip ON trip_itinerary_days (trip_id, day_number);

CREATE TABLE IF NOT EXISTS trip_highlights (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_highlights_trip ON trip_highlights (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_inclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_inclusions_trip ON trip_inclusions (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_exclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_exclusions_trip ON trip_exclusions (trip_id, sort_order);

CREATE TABLE IF NOT EXISTS trip_sections (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  block_type TEXT NOT NULL CHECK (block_type IN ('text', 'image_text', 'gallery', 'highlights', 'faq', 'info')),
  title TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_sections_trip ON trip_sections (trip_id, sort_order);

-- 7. Réservations et demandes sur-mesure (avec instantané tarifaire immuable)
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. Témoignages, Équipe, FAQ, Galerie Instagram
CREATE TABLE IF NOT EXISTS testimonials (
  id SERIAL PRIMARY KEY,
  author_name TEXT NOT NULL,
  author_city TEXT NOT NULL DEFAULT '',
  trip_title TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  published_date TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_members (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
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
  caption TEXT NOT NULL DEFAULT '',
  post_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);
