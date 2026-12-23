-- =============================================================================
-- Migration 006 : Mise à jour de l'identité de marque AL TOUGHA -> Smart Orga
-- Non destructif : met uniquement à jour les textes publics visibles.
-- Ne modifie aucun nom de table, bucket Storage, URL de média ou réservation.
-- =============================================================================

UPDATE public.site_settings
SET
  agency_name = regexp_replace(agency_name, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  instagram_handle = CASE
    WHEN lower(trim(instagram_handle)) IN ('@al_tougha', 'al_tougha', '@al-tougha') THEN '@smart_orga'
    ELSE instagram_handle
  END,
  footer_description = regexp_replace(footer_description, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  terms_content = regexp_replace(terms_content, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  privacy_content = regexp_replace(privacy_content, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  cancellation_general_content = regexp_replace(cancellation_general_content, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi');

UPDATE public.homepage_settings
SET
  hero_title_highlight = regexp_replace(hero_title_highlight, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  hero_description = regexp_replace(hero_description, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  why_title = regexp_replace(why_title, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  why_subtitle = regexp_replace(why_subtitle, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  team_title = regexp_replace(team_title, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  team_subtitle = regexp_replace(team_subtitle, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi');

UPDATE public.homepage_sections
SET label = regexp_replace(label, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi')
WHERE label ~* 'al[\s_-]*tougha';

UPDATE public.trips
SET
  seo_title = regexp_replace(seo_title, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  seo_description = regexp_replace(seo_description, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  full_description = regexp_replace(full_description, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  short_description = regexp_replace(short_description, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi')
WHERE seo_title ~* 'al[\s_-]*tougha'
   OR seo_description ~* 'al[\s_-]*tougha'
   OR full_description ~* 'al[\s_-]*tougha'
   OR short_description ~* 'al[\s_-]*tougha';

UPDATE public.trip_inclusions
SET label = regexp_replace(label, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi')
WHERE label ~* 'al[\s_-]*tougha';

UPDATE public.team_members
SET
  name = regexp_replace(name, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  role = regexp_replace(role, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  bio = regexp_replace(bio, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi')
WHERE name ~* 'al[\s_-]*tougha'
   OR role ~* 'al[\s_-]*tougha'
   OR bio ~* 'al[\s_-]*tougha';

UPDATE public.faqs
SET
  question = regexp_replace(question, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi'),
  answer = regexp_replace(answer, '\mal[\s_-]*tougha\M', 'Smart Orga', 'gi')
WHERE question ~* 'al[\s_-]*tougha'
   OR answer ~* 'al[\s_-]*tougha';

-- Note : vérifiez aussi votre adresse email publique dans le tableau de bord (ex: contact@al-tougha.ma).
