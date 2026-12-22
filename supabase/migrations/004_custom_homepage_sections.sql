-- =============================================================================
-- Migration 004 : Sections personnalisées dynamiques de la page d'accueil
-- =============================================================================
-- Additive, non destructive et réexécutable (idempotente).
-- Ne modifie ni ne supprime aucune donnée existante ni aucune migration précédente.
-- La section permanente « Voyages à la une » (trips.is_featured) reste indépendante.
-- À exécuter manuellement dans l'éditeur SQL Supabase avant déploiement.

-- 1. Table principale des sections personnalisées
CREATE TABLE IF NOT EXISTS public.custom_homepage_sections (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_sections_active_order
  ON public.custom_homepage_sections (is_active, sort_order, id);

DROP TRIGGER IF EXISTS trg_custom_homepage_sections_updated_at ON public.custom_homepage_sections;
CREATE TRIGGER trg_custom_homepage_sections_updated_at
  BEFORE UPDATE ON public.custom_homepage_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Table de liaison section <-> voyages (ordre indépendant par section)
-- Supprimer une section supprime uniquement ses liaisons, jamais les voyages.
CREATE TABLE IF NOT EXISTS public.custom_homepage_section_trips (
  id SERIAL PRIMARY KEY,
  section_id INTEGER NOT NULL REFERENCES public.custom_homepage_sections(id) ON DELETE CASCADE,
  trip_id INTEGER NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (section_id, trip_id)
);

CREATE INDEX IF NOT EXISTS idx_custom_section_trips_section_order
  ON public.custom_homepage_section_trips (section_id, sort_order, id);

CREATE INDEX IF NOT EXISTS idx_custom_section_trips_trip
  ON public.custom_homepage_section_trips (trip_id);

-- 3. Activation RLS
ALTER TABLE public.custom_homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_homepage_section_trips ENABLE ROW LEVEL SECURITY;

-- 4. Privilèges SQL explicites (alignés sur la migration 002)
REVOKE ALL ON TABLE
  public.custom_homepage_sections,
  public.custom_homepage_section_trips
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.custom_homepage_sections,
  public.custom_homepage_section_trips
TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.custom_homepage_sections,
  public.custom_homepage_section_trips
TO authenticated;

GRANT ALL ON TABLE
  public.custom_homepage_sections,
  public.custom_homepage_section_trips
TO service_role;

GRANT USAGE, SELECT ON SEQUENCE
  public.custom_homepage_sections_id_seq,
  public.custom_homepage_section_trips_id_seq
TO authenticated, service_role;

-- 5. Politiques RLS
DROP POLICY IF EXISTS "custom_homepage_sections_public_read" ON public.custom_homepage_sections;
CREATE POLICY "custom_homepage_sections_public_read"
  ON public.custom_homepage_sections
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_sections_admin_insert" ON public.custom_homepage_sections;
CREATE POLICY "custom_homepage_sections_admin_insert"
  ON public.custom_homepage_sections
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_sections_admin_update" ON public.custom_homepage_sections;
CREATE POLICY "custom_homepage_sections_admin_update"
  ON public.custom_homepage_sections
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_sections_admin_delete" ON public.custom_homepage_sections;
CREATE POLICY "custom_homepage_sections_admin_delete"
  ON public.custom_homepage_sections
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_section_trips_public_read" ON public.custom_homepage_section_trips;
CREATE POLICY "custom_homepage_section_trips_public_read"
  ON public.custom_homepage_section_trips
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.custom_homepage_sections s
        WHERE s.id = section_id
          AND s.is_active = TRUE
      )
      AND EXISTS (
        SELECT 1
        FROM public.trips t
        WHERE t.id = trip_id
          AND t.status = 'published'
      )
    )
  );

DROP POLICY IF EXISTS "custom_homepage_section_trips_admin_insert" ON public.custom_homepage_section_trips;
CREATE POLICY "custom_homepage_section_trips_admin_insert"
  ON public.custom_homepage_section_trips
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_section_trips_admin_update" ON public.custom_homepage_section_trips;
CREATE POLICY "custom_homepage_section_trips_admin_update"
  ON public.custom_homepage_section_trips
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "custom_homepage_section_trips_admin_delete" ON public.custom_homepage_section_trips;
CREATE POLICY "custom_homepage_section_trips_admin_delete"
  ON public.custom_homepage_section_trips
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 6. Initialisation unique et non destructive à partir des sections historiques
-- Exécutée uniquement si custom_homepage_sections est entièrement vide.
DO $$
DECLARE
  v_weekly_id INTEGER;
  v_showcase_id INTEGER;
  v_offers_id INTEGER;
  v_cat_id INTEGER;
  v_cat_title TEXT;
  v_cat_desc TEXT;
  v_weekly_title TEXT;
  v_weekly_desc TEXT;
  v_offers_title TEXT;
  v_offers_desc TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.custom_homepage_sections) THEN
    SELECT
      COALESCE(NULLIF(trim(weekly_title), ''), 'Voyages de la Semaine'),
      COALESCE(weekly_subtitle, ''),
      COALESCE(NULLIF(trim(special_offers_title), ''), 'Offres Spéciales & Bons Plans'),
      COALESCE(special_offers_subtitle, ''),
      category_showcase_id
    INTO
      v_weekly_title,
      v_weekly_desc,
      v_offers_title,
      v_offers_desc,
      v_cat_id
    FROM public.homepage_settings
    WHERE id = 1;

    v_weekly_title := COALESCE(v_weekly_title, 'Voyages de la Semaine');
    v_weekly_desc := COALESCE(v_weekly_desc, '');
    v_offers_title := COALESCE(v_offers_title, 'Offres Spéciales & Bons Plans');
    v_offers_desc := COALESCE(v_offers_desc, '');

    -- Section 1 : Voyages de la Semaine
    INSERT INTO public.custom_homepage_sections (title, description, sort_order, is_active)
    VALUES (v_weekly_title, v_weekly_desc, 1, TRUE)
    RETURNING id INTO v_weekly_id;

    INSERT INTO public.custom_homepage_section_trips (section_id, trip_id, sort_order)
    SELECT v_weekly_id, t.id, ROW_NUMBER() OVER (ORDER BY t.sort_order ASC, t.id DESC)
    FROM public.trips t
    WHERE t.status = 'published' AND t.is_weekly = TRUE
    ON CONFLICT (section_id, trip_id) DO NOTHING;

    -- Section 2 : Catégorie mise en avant (ex : Désert & Aventure)
    IF v_cat_id IS NOT NULL THEN
      SELECT id, title, COALESCE(description, '')
      INTO v_cat_id, v_cat_title, v_cat_desc
      FROM public.trip_categories
      WHERE id = v_cat_id AND is_active = TRUE
      LIMIT 1;
    END IF;

    IF v_cat_id IS NULL THEN
      SELECT id, title, COALESCE(description, '')
      INTO v_cat_id, v_cat_title, v_cat_desc
      FROM public.trip_categories
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, id ASC
      OFFSET 1 LIMIT 1;
    END IF;

    IF v_cat_id IS NULL THEN
      SELECT id, title, COALESCE(description, '')
      INTO v_cat_id, v_cat_title, v_cat_desc
      FROM public.trip_categories
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, id ASC
      LIMIT 1;
    END IF;

    IF v_cat_id IS NOT NULL THEN
      INSERT INTO public.custom_homepage_sections (title, description, sort_order, is_active)
      VALUES (v_cat_title, v_cat_desc, 2, TRUE)
      RETURNING id INTO v_showcase_id;

      INSERT INTO public.custom_homepage_section_trips (section_id, trip_id, sort_order)
      SELECT v_showcase_id, t.id, ROW_NUMBER() OVER (ORDER BY t.sort_order ASC, t.id DESC)
      FROM public.trips t
      WHERE t.status = 'published' AND t.category_id = v_cat_id
      ON CONFLICT (section_id, trip_id) DO NOTHING;
    END IF;

    -- Section 3 : Offres Spéciales & Bons Plans
    INSERT INTO public.custom_homepage_sections (title, description, sort_order, is_active)
    VALUES (v_offers_title, v_offers_desc, 3, TRUE)
    RETURNING id INTO v_offers_id;

    INSERT INTO public.custom_homepage_section_trips (section_id, trip_id, sort_order)
    SELECT v_offers_id, t.id, ROW_NUMBER() OVER (ORDER BY t.sort_order ASC, t.id DESC)
    FROM public.trips t
    WHERE t.status = 'published' AND t.is_special_offer = TRUE
    ON CONFLICT (section_id, trip_id) DO NOTHING;
  END IF;
END;
$$;
