-- =============================================================================
-- Migration 002 : Politiques RLS complètes (19 tables) + Supabase Storage
-- =============================================================================
-- Non destructif : DROP POLICY IF EXISTS avant chaque CREATE POLICY pour être idempotent.
-- Ne pas exécuter en production sans validation préalable.

-- Fonction helper sécurisée (sans récursion RLS grâce à SECURITY DEFINER + search_path figé)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- =============================================================================
-- Activation du RLS sur TOUTES les 19 tables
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
-- 1. profiles (privé : l'utilisateur lit son profil ; seul l'admin gère tout)
-- =============================================================================
DROP POLICY IF EXISTS "Lecture de son propre profil ou admin" ON public.profiles;
CREATE POLICY "Lecture de son propre profil ou admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Gestion admin des profils" ON public.profiles;
CREATE POLICY "Gestion admin des profils" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 2. site_settings / homepage_settings / homepage_sections (lecture publique, écriture admin)
-- =============================================================================
DROP POLICY IF EXISTS "Lecture publique site_settings" ON public.site_settings;
CREATE POLICY "Lecture publique site_settings" ON public.site_settings
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Gestion admin site_settings" ON public.site_settings;
CREATE POLICY "Gestion admin site_settings" ON public.site_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique homepage_settings" ON public.homepage_settings;
CREATE POLICY "Lecture publique homepage_settings" ON public.homepage_settings
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Gestion admin homepage_settings" ON public.homepage_settings;
CREATE POLICY "Gestion admin homepage_settings" ON public.homepage_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lecture publique homepage_sections" ON public.homepage_sections;
CREATE POLICY "Lecture publique homepage_sections" ON public.homepage_sections
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Gestion admin homepage_sections" ON public.homepage_sections;
CREATE POLICY "Gestion admin homepage_sections" ON public.homepage_sections
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 3. trip_categories (actives visibles publiquement, gestion admin)
-- =============================================================================
DROP POLICY IF EXISTS "Lecture publique catégories actives" ON public.trip_categories;
CREATE POLICY "Lecture publique catégories actives" ON public.trip_categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin catégories" ON public.trip_categories;
CREATE POLICY "Gestion admin catégories" ON public.trip_categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 4. trips (publiés visibles publiquement, brouillons réservés à l'admin)
-- =============================================================================
DROP POLICY IF EXISTS "Lecture publique des voyages publiés" ON public.trips;
CREATE POLICY "Lecture publique des voyages publiés" ON public.trips
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "Gestion admin des voyages" ON public.trips;
CREATE POLICY "Gestion admin des voyages" ON public.trips
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 5. Tables enfants liées à trips (visibles si le voyage parent est publié)
-- =============================================================================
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

-- =============================================================================
-- 6. bookings (insertion publique strictement 'nouvelle', lecture/gestion admin)
-- =============================================================================
DROP POLICY IF EXISTS "Création publique des demandes de réservation" ON public.bookings;
CREATE POLICY "Création publique des demandes de réservation" ON public.bookings
  FOR INSERT WITH CHECK (status = 'nouvelle' AND internal_notes = '');

DROP POLICY IF EXISTS "Lecture et gestion admin des réservations" ON public.bookings;
CREATE POLICY "Lecture et gestion admin des réservations" ON public.bookings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- 7. testimonials / team_members / faqs / instagram_posts
-- =============================================================================
DROP POLICY IF EXISTS "Lecture publique avis publiés" ON public.testimonials;
CREATE POLICY "Lecture publique avis publiés" ON public.testimonials
  FOR SELECT USING (is_published = TRUE OR public.is_admin());

-- Un visiteur public ne peut soumettre qu'un avis non vérifié et en attente de modération
DROP POLICY IF EXISTS "Soumission publique avis en attente" ON public.testimonials;
CREATE POLICY "Soumission publique avis en attente" ON public.testimonials
  FOR INSERT WITH CHECK (is_published = FALSE AND is_verified = FALSE);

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
-- 8. Supabase Storage : bucket 'al-tougha-media' (lecture publique, écriture admin)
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
