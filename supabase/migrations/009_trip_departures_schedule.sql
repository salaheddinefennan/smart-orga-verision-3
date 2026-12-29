-- Migration non destructive : métadonnées de planification des départs (spécifiques / récurrents)
-- Conserve intégralement tous les voyages et toutes les lignes existantes de public.trip_departures.
-- À exécuter manuellement dans Supabase SQL Editor lorsque souhaité (le code reste compatible avant exécution).

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS departure_mode TEXT
    CHECK (departure_mode IS NULL OR departure_mode IN ('specific', 'recurring'));

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS recurrence_days JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS recurrence_start DATE;

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS recurrence_end DATE;

-- Index utile pour trier/filtrer les prochains départs à venir par date
CREATE INDEX IF NOT EXISTS idx_trip_departures_trip_active_date
  ON public.trip_departures (trip_id, is_active, departure_date, sort_order, id);
