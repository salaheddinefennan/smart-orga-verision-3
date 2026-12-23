-- =============================================================================
-- Migration 001 : Schéma relationnel complet Smart Orga (PostgreSQL / Supabase)
-- =============================================================================
-- Non destructif et réexécutable (IF NOT EXISTS / DO $$ ... $$).
-- Ne pas exécuter en production sans validation préalable.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Fonction générique sécurisée pour maintenir updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 1. Profils administrateurs et utilisateurs (liés à Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'editor', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Création automatique d'un profil (rôle 'user') à l'inscription dans auth.users.
-- Aucun e-mail administrateur n'est codé en dur et raw_user_meta_data->>'role'
-- est volontairement ignoré pour empêcher toute élévation de privilèges.
CREATE OR REPLACE FUNCTION public.handle_new_user()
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

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Paramètres généraux du site
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  agency_name TEXT NOT NULL DEFAULT 'Smart Orga',
  logo_url TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  top_bar_departures TEXT NOT NULL DEFAULT '',
  top_bar_destinations TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  instagram_handle TEXT NOT NULL DEFAULT '@smart_orga',
  facebook_url TEXT NOT NULL DEFAULT '',
  tiktok_url TEXT NOT NULL DEFAULT '',
  footer_description TEXT NOT NULL DEFAULT '',
  terms_content TEXT NOT NULL DEFAULT '',
  privacy_content TEXT NOT NULL DEFAULT '',
  cancellation_general_content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Catégories de voyages (créée avant homepage_settings pour la clé étrangère)
CREATE TABLE IF NOT EXISTS public.trip_categories (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trip_categories_active_sort
  ON public.trip_categories (is_active, sort_order, id);

-- 4. Paramètres et sections de la page d'accueil
CREATE TABLE IF NOT EXISTS public.homepage_settings (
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
  category_showcase_id INTEGER REFERENCES public.trip_categories(id) ON DELETE SET NULL,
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
ALTER TABLE public.homepage_settings ADD COLUMN IF NOT EXISTS featured_kicker TEXT NOT NULL DEFAULT '';
ALTER TABLE public.homepage_settings ADD COLUMN IF NOT EXISTS testimonials_badge TEXT NOT NULL DEFAULT '';

DROP TRIGGER IF EXISTS trg_homepage_settings_updated_at ON public.homepage_settings;
CREATE TRIGGER trg_homepage_settings_updated_at
  BEFORE UPDATE ON public.homepage_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.homepage_sections (
  id SERIAL PRIMARY KEY,
  section_key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 5. Voyages / Séjours
CREATE TABLE IF NOT EXISTS public.trips (
  id SERIAL PRIMARY KEY,
  category_id INTEGER REFERENCES public.trip_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  destination TEXT NOT NULL CHECK (char_length(trim(destination)) >= 1),
  region TEXT NOT NULL DEFAULT '',
  itinerary_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  duration_label TEXT NOT NULL DEFAULT '',
  participants_range TEXT NOT NULL DEFAULT '',
  departure_cities TEXT NOT NULL DEFAULT '',
  promo_banner_text TEXT NOT NULL DEFAULT '',
  base_price INTEGER NOT NULL DEFAULT 0 CHECK (base_price >= 0),
  old_price INTEGER CHECK (old_price IS NULL OR old_price >= 0),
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

CREATE INDEX IF NOT EXISTS idx_trips_status_sort ON public.trips (status, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_trips_category_id ON public.trips (category_id);
CREATE INDEX IF NOT EXISTS idx_trips_flags ON public.trips (status, is_featured, is_weekly, is_special_offer);

DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;
CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Images, Départs, Formules, Programme, Points forts, Inclus/Exclus, Blocs de contenu
CREATE TABLE IF NOT EXISTS public.trip_images (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  url_thumb TEXT NOT NULL,
  url_card TEXT NOT NULL,
  url_large TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_images_trip ON public.trip_images (trip_id, is_primary DESC, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_departures (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  departure_date DATE,
  label TEXT NOT NULL,
  seats_info TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_departures_trip ON public.trip_departures (trip_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_packages (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  old_price INTEGER CHECK (old_price IS NULL OR old_price >= 0),
  included_services TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_packages_trip ON public.trip_packages (trip_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_itinerary_days (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number >= 1),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  activities JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_trip_days_trip ON public.trip_itinerary_days (trip_id, day_number, id);

CREATE TABLE IF NOT EXISTS public.trip_highlights (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_highlights_trip ON public.trip_highlights (trip_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_inclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_inclusions_trip ON public.trip_inclusions (trip_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_exclusions (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_exclusions_trip ON public.trip_exclusions (trip_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.trip_sections (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  block_type TEXT NOT NULL CHECK (block_type IN ('text', 'image_text', 'gallery', 'highlights', 'faq', 'info')),
  title TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trip_sections_trip ON public.trip_sections (trip_id, sort_order, id);

-- 7. Réservations et demandes sur-mesure (avec instantané tarifaire immuable)
CREATE TABLE IF NOT EXISTS public.bookings (
  id SERIAL PRIMARY KEY,
  trip_id INTEGER REFERENCES public.trips(id) ON DELETE SET NULL,
  package_id INTEGER REFERENCES public.trip_packages(id) ON DELETE SET NULL,
  trip_title_snapshot TEXT NOT NULL,
  package_name_snapshot TEXT NOT NULL DEFAULT '',
  reference_price_snapshot INTEGER NOT NULL DEFAULT 0 CHECK (reference_price_snapshot >= 0),
  departure_label TEXT NOT NULL DEFAULT '',
  participants_count INTEGER NOT NULL DEFAULT 1 CHECK (participants_count BETWEEN 1 AND 200),
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  customer_phone TEXT NOT NULL CHECK (char_length(trim(customer_phone)) >= 6),
  customer_email TEXT NOT NULL DEFAULT '',
  customer_notes TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle', 'en_cours', 'confirmee', 'refusee', 'annulee')),
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'devis_prive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON public.bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_created_desc ON public.bookings (created_at DESC);

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Témoignages, Équipe, FAQ, Galerie Instagram
CREATE TABLE IF NOT EXISTS public.testimonials (
  id SERIAL PRIMARY KEY,
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) >= 2),
  author_city TEXT NOT NULL DEFAULT '',
  trip_title TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK (char_length(trim(comment)) >= 5),
  published_date TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_testimonials_pub_sort ON public.testimonials (is_published, sort_order, id DESC);

CREATE TABLE IF NOT EXISTS public.team_members (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  role TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.faqs (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL CHECK (char_length(trim(question)) >= 1),
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.instagram_posts (
  id SERIAL PRIMARY KEY,
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  post_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);
