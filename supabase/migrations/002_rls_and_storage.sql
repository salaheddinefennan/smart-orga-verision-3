-- =============================================================================
-- Migration 002 : Privilèges SQL, Sécurité RLS (19 tables), Séquences & Storage
-- =============================================================================
-- Non destructif et réexécutable (idempotent).
-- Ne pas exécuter en production sans validation préalable.

-- =============================================================================
-- 1. Contrainte FK de sécurité sur une base préexistante (category_showcase_id)
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'homepage_settings_category_showcase_id_fkey'
      AND conrelid = 'public.homepage_settings'::regclass
  ) THEN
    -- Nettoie d'éventuelles références orphelines avant ajout de la FK
    UPDATE public.homepage_settings hs
    SET category_showcase_id = NULL
    WHERE category_showcase_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.trip_categories tc WHERE tc.id = hs.category_showcase_id
      );

    ALTER TABLE public.homepage_settings
      ADD CONSTRAINT homepage_settings_category_showcase_id_fkey
      FOREIGN KEY (category_showcase_id)
      REFERENCES public.trip_categories(id)
      ON DELETE SET NULL;
  END IF;
END;
$$;

-- =============================================================================
-- 2. Fonction is_admin() durcie + garde anti-élévation de privilèges sur profiles
-- =============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    auth.uid() IS NOT NULL AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'admin'
    ),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- Protection supplémentaire : empêche toute modification de profiles.role
-- par un utilisateur non-admin (même en cas de mauvaise configuration future).
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND COALESCE(current_setting('request.jwt.claim.role', TRUE), '') <> 'service_role'
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Modification du rôle refusée : droits administrateur requis.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_role_self_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_escalation();

-- =============================================================================
-- 3. Privilèges SQL explicites (principe du moindre privilège)
-- =============================================================================
-- Réinitialise d'abord les droits sur toutes les tables publiques AL TOUGHA
REVOKE ALL ON TABLE
  public.profiles,
  public.site_settings,
  public.homepage_settings,
  public.homepage_sections,
  public.trip_categories,
  public.trips,
  public.trip_images,
  public.trip_departures,
  public.trip_packages,
  public.trip_itinerary_days,
  public.trip_highlights,
  public.trip_inclusions,
  public.trip_exclusions,
  public.trip_sections,
  public.bookings,
  public.testimonials,
  public.team_members,
  public.faqs,
  public.instagram_posts
FROM PUBLIC, anon, authenticated;

-- Droits de lecture publique (filtrés ensuite par RLS)
GRANT SELECT ON TABLE
  public.site_settings,
  public.homepage_settings,
  public.homepage_sections,
  public.trip_categories,
  public.trips,
  public.trip_images,
  public.trip_departures,
  public.trip_packages,
  public.trip_itinerary_days,
  public.trip_highlights,
  public.trip_inclusions,
  public.trip_exclusions,
  public.trip_sections,
  public.testimonials,
  public.team_members,
  public.faqs,
  public.instagram_posts
TO anon, authenticated;

-- Droits d'insertion publique uniquement sur les demandes de réservation et avis (filtrés par RLS)
GRANT INSERT ON TABLE public.bookings, public.testimonials TO anon, authenticated;

-- Droits authentifiés (strictement limités par les politiques RLS public.is_admin())
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.site_settings,
  public.homepage_settings,
  public.homepage_sections,
  public.trip_categories,
  public.trips,
  public.trip_images,
  public.trip_departures,
  public.trip_packages,
  public.trip_itinerary_days,
  public.trip_highlights,
  public.trip_inclusions,
  public.trip_exclusions,
  public.trip_sections,
  public.bookings,
  public.testimonials,
  public.team_members,
  public.faqs,
  public.instagram_posts
TO authenticated;
GRANT SELECT ON TABLE public.bookings TO authenticated;

-- Droits complets pour service_role (backend serveur uniquement, jamais exposé au navigateur)
GRANT ALL ON TABLE
  public.profiles,
  public.site_settings,
  public.homepage_settings,
  public.homepage_sections,
  public.trip_categories,
  public.trips,
  public.trip_images,
  public.trip_departures,
  public.trip_packages,
  public.trip_itinerary_days,
  public.trip_highlights,
  public.trip_inclusions,
  public.trip_exclusions,
  public.trip_sections,
  public.bookings,
  public.testimonials,
  public.team_members,
  public.faqs,
  public.instagram_posts
TO service_role;

-- Privilèges sur les séquences SERIAL
REVOKE ALL ON SEQUENCE
  public.homepage_sections_id_seq,
  public.trip_categories_id_seq,
  public.trips_id_seq,
  public.trip_images_id_seq,
  public.trip_departures_id_seq,
  public.trip_packages_id_seq,
  public.trip_itinerary_days_id_seq,
  public.trip_highlights_id_seq,
  public.trip_inclusions_id_seq,
  public.trip_exclusions_id_seq,
  public.trip_sections_id_seq,
  public.bookings_id_seq,
  public.testimonials_id_seq,
  public.team_members_id_seq,
  public.faqs_id_seq,
  public.instagram_posts_id_seq
FROM PUBLIC, anon, authenticated;

-- Seules les séquences de soumission publique sont accessibles à anon
GRANT USAGE, SELECT ON SEQUENCE
  public.bookings_id_seq,
  public.testimonials_id_seq
TO anon;

-- Utilisateurs authentifiés (opérations protégées par RLS admin)
GRANT USAGE, SELECT ON SEQUENCE
  public.homepage_sections_id_seq,
  public.trip_categories_id_seq,
  public.trips_id_seq,
  public.trip_images_id_seq,
  public.trip_departures_id_seq,
  public.trip_packages_id_seq,
  public.trip_itinerary_days_id_seq,
  public.trip_highlights_id_seq,
  public.trip_inclusions_id_seq,
  public.trip_exclusions_id_seq,
  public.trip_sections_id_seq,
  public.bookings_id_seq,
  public.testimonials_id_seq,
  public.team_members_id_seq,
  public.faqs_id_seq,
  public.instagram_posts_id_seq
TO authenticated, service_role;

-- =============================================================================
-- 4. Activation du RLS sur TOUTES les 19 tables
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_highlights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_inclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instagram_posts ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 5. Politiques RLS par table
-- =============================================================================

-- 5.1 profiles : lecture personnelle ou admin, modification réservée aux admins
DROP POLICY IF EXISTS "Lecture de son propre profil ou admin" ON public.profiles;
CREATE POLICY "Lecture de son propre profil ou admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Gestion admin des profils" ON public.profiles;
CREATE POLICY "Gestion admin des profils" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.2 site_settings / homepage_settings / homepage_sections
DROP POLICY IF EXISTS "Lecture publique site_settings" ON public.site_settings;
CREATE POLICY "Lecture publique site_settings" ON public.site_settings
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Gestion admin site_settings" ON public.site_settings;
CREATE POLICY "Gestion admin site_settings" ON public.site_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique homepage_settings" ON public.homepage_settings;
CREATE POLICY "Lecture publique homepage_settings" ON public.homepage_settings
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Gestion admin homepage_settings" ON public.homepage_settings;
CREATE POLICY "Gestion admin homepage_settings" ON public.homepage_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique homepage_sections" ON public.homepage_sections;
CREATE POLICY "Lecture publique homepage_sections" ON public.homepage_sections
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Gestion admin homepage_sections" ON public.homepage_sections;
CREATE POLICY "Gestion admin homepage_sections" ON public.homepage_sections
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.3 trip_categories
DROP POLICY IF EXISTS "Lecture publique catégories actives" ON public.trip_categories;
CREATE POLICY "Lecture publique catégories actives" ON public.trip_categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin catégories" ON public.trip_categories;
CREATE POLICY "Gestion admin catégories" ON public.trip_categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.4 trips
DROP POLICY IF EXISTS "Lecture publique des voyages publiés" ON public.trips;
CREATE POLICY "Lecture publique des voyages publiés" ON public.trips
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin des voyages" ON public.trips;
CREATE POLICY "Gestion admin des voyages" ON public.trips
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.5 Tables enfants liées à trips
DROP POLICY IF EXISTS "Lecture publique trip_images" ON public.trip_images;
CREATE POLICY "Lecture publique trip_images" ON public.trip_images
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_images" ON public.trip_images;
CREATE POLICY "Gestion admin trip_images" ON public.trip_images
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_departures" ON public.trip_departures;
CREATE POLICY "Lecture publique trip_departures" ON public.trip_departures
  FOR SELECT USING (
    public.is_admin() OR (
      is_active = TRUE AND EXISTS (
        SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
      )
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_departures" ON public.trip_departures;
CREATE POLICY "Gestion admin trip_departures" ON public.trip_departures
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_packages" ON public.trip_packages;
CREATE POLICY "Lecture publique trip_packages" ON public.trip_packages
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_packages" ON public.trip_packages;
CREATE POLICY "Gestion admin trip_packages" ON public.trip_packages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_itinerary_days" ON public.trip_itinerary_days;
CREATE POLICY "Lecture publique trip_itinerary_days" ON public.trip_itinerary_days
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_itinerary_days" ON public.trip_itinerary_days;
CREATE POLICY "Gestion admin trip_itinerary_days" ON public.trip_itinerary_days
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_highlights" ON public.trip_highlights;
CREATE POLICY "Lecture publique trip_highlights" ON public.trip_highlights
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_highlights" ON public.trip_highlights;
CREATE POLICY "Gestion admin trip_highlights" ON public.trip_highlights
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_inclusions" ON public.trip_inclusions;
CREATE POLICY "Lecture publique trip_inclusions" ON public.trip_inclusions
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_inclusions" ON public.trip_inclusions;
CREATE POLICY "Gestion admin trip_inclusions" ON public.trip_inclusions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_exclusions" ON public.trip_exclusions;
CREATE POLICY "Lecture publique trip_exclusions" ON public.trip_exclusions
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_exclusions" ON public.trip_exclusions;
CREATE POLICY "Gestion admin trip_exclusions" ON public.trip_exclusions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique trip_sections" ON public.trip_sections;
CREATE POLICY "Lecture publique trip_sections" ON public.trip_sections
  FOR SELECT USING (
    public.is_admin() OR (
      is_visible = TRUE AND EXISTS (
        SELECT 1 FROM public.trips t WHERE t.id = trip_id AND t.status = 'published'
      )
    )
  );
DROP POLICY IF EXISTS "Gestion admin trip_sections" ON public.trip_sections;
CREATE POLICY "Gestion admin trip_sections" ON public.trip_sections
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.6 bookings : soumission publique strictement 'nouvelle' + champs valides, aucune lecture publique
DROP POLICY IF EXISTS "Création publique des demandes de réservation" ON public.bookings;
CREATE POLICY "Création publique des demandes de réservation" ON public.bookings
  FOR INSERT WITH CHECK (
    status = 'nouvelle'
    AND internal_notes = ''
    AND participants_count BETWEEN 1 AND 200
    AND char_length(trim(customer_name)) >= 2
    AND char_length(trim(customer_phone)) >= 6
  );

DROP POLICY IF EXISTS "Lecture et gestion admin des réservations" ON public.bookings;
CREATE POLICY "Lecture et gestion admin des réservations" ON public.bookings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5.7 testimonials / team_members / faqs / instagram_posts
DROP POLICY IF EXISTS "Lecture publique avis publiés" ON public.testimonials;
CREATE POLICY "Lecture publique avis publiés" ON public.testimonials
  FOR SELECT USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Soumission publique avis en attente" ON public.testimonials;
CREATE POLICY "Soumission publique avis en attente" ON public.testimonials
  FOR INSERT WITH CHECK (
    is_published = FALSE
    AND is_verified = FALSE
    AND rating BETWEEN 1 AND 5
    AND char_length(trim(author_name)) >= 2
    AND char_length(trim(comment)) >= 5
  );

DROP POLICY IF EXISTS "Gestion admin avis" ON public.testimonials;
CREATE POLICY "Gestion admin avis" ON public.testimonials
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique équipe active" ON public.team_members;
CREATE POLICY "Lecture publique équipe active" ON public.team_members
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin équipe" ON public.team_members;
CREATE POLICY "Gestion admin équipe" ON public.team_members
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique FAQ publiées" ON public.faqs;
CREATE POLICY "Lecture publique FAQ publiées" ON public.faqs
  FOR SELECT USING (is_published = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin FAQ" ON public.faqs;
CREATE POLICY "Gestion admin FAQ" ON public.faqs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique Instagram publiés" ON public.instagram_posts;
CREATE POLICY "Lecture publique Instagram publiés" ON public.instagram_posts
  FOR SELECT USING (is_published = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin Instagram" ON public.instagram_posts;
CREATE POLICY "Gestion admin Instagram" ON public.instagram_posts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 6. Supabase Storage : bucket 'al-tougha-media' (lecture publique, écriture admin)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'al-tougha-media',
  'al-tougha-media',
  TRUE,
  10485760,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Lecture publique médias AL TOUGHA" ON storage.objects;
CREATE POLICY "Lecture publique médias AL TOUGHA" ON storage.objects
  FOR SELECT USING (bucket_id = 'al-tougha-media');

DROP POLICY IF EXISTS "Upload admin médias AL TOUGHA" ON storage.objects;
CREATE POLICY "Upload admin médias AL TOUGHA" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'al-tougha-media' AND public.is_admin());

DROP POLICY IF EXISTS "Modification admin médias AL TOUGHA" ON storage.objects;
CREATE POLICY "Modification admin médias AL TOUGHA" ON storage.objects
  FOR UPDATE USING (bucket_id = 'al-tougha-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'al-tougha-media' AND public.is_admin());

DROP POLICY IF EXISTS "Suppression admin médias AL TOUGHA" ON storage.objects;
CREATE POLICY "Suppression admin médias AL TOUGHA" ON storage.objects
  FOR DELETE USING (bucket_id = 'al-tougha-media' AND public.is_admin());
