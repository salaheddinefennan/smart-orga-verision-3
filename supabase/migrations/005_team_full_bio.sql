-- =============================================================================
-- Migration 005 : Description complète (full_bio) pour les membres de l'équipe
-- Non destructif : conserve intégralement tous les enregistrements existants.
-- =============================================================================

ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS full_bio TEXT NOT NULL DEFAULT '';
