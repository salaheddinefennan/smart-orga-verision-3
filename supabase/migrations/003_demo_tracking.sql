-- =============================================================================
-- Migration 003 : Suivi des données de démonstration & verrou d'initialisation
-- =============================================================================
-- Non destructif et réexécutable (idempotent).
-- Permet :
--   1. D'identifier explicitement les données de démonstration (is_demo = TRUE)
--      par rapport aux données réelles créées par l'administrateur (is_demo = FALSE).
--   2. De verrouiller l'initialisation automatique (site_settings.demo_seeded_at)
--      afin qu'une donnée de démo supprimée par l'administrateur ne réapparaisse JAMAIS.
-- Ne pas exécuter en production sans validation préalable.

-- 1. Verrou d'initialisation unique sur site_settings
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS demo_seeded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS demo_seed_version TEXT NOT NULL DEFAULT '';

-- 2. Distinction fiable entre données de démonstration et données réelles
ALTER TABLE public.trip_categories
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.faqs
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.instagram_posts
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Index légers pour le filtrage éventuel côté Dashboard
CREATE INDEX IF NOT EXISTS idx_trips_is_demo ON public.trips (is_demo);
CREATE INDEX IF NOT EXISTS idx_trip_categories_is_demo ON public.trip_categories (is_demo);
