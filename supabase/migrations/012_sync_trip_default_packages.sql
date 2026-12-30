-- Migration 012: Ensure every trip has a default package (NORMAL) synced with trips.base_price / old_price
-- Idempotent & non-destructive: preserves all existing packages and prices.
-- Do NOT re-run if already applied. Execute manually in Supabase SQL Editor.

-- 1. Backfill a NORMAL default package for any legacy trip that currently has 0 packages
INSERT INTO public.trip_packages (
  trip_id,
  name,
  description,
  price,
  old_price,
  included_services,
  conditions,
  is_default,
  sort_order
)
SELECT
  t.id,
  'NORMAL',
  '',
  COALESCE(t.base_price, 0),
  CASE WHEN t.old_price IS NOT NULL AND t.old_price > 0 THEN t.old_price ELSE NULL END,
  '',
  '',
  TRUE,
  0
FROM public.trips t
WHERE NOT EXISTS (
  SELECT 1 FROM public.trip_packages tp WHERE tp.trip_id = t.id
);

-- 2. Normalize trips that have packages so strictly ONE row per trip has is_default = TRUE
-- Prefer an existing is_default = TRUE row (lowest sort_order, id), otherwise the first package.
WITH ranked_defaults AS (
  SELECT
    id,
    trip_id,
    ROW_NUMBER() OVER (
      PARTITION BY trip_id
      ORDER BY (CASE WHEN is_default THEN 0 ELSE 1 END) ASC, sort_order ASC, id ASC
    ) AS rn
  FROM public.trip_packages
)
UPDATE public.trip_packages tp
SET is_default = (rd.rn = 1)
FROM ranked_defaults rd
WHERE tp.id = rd.id
  AND tp.is_default IS DISTINCT FROM (rd.rn = 1);

-- 3. Sync trips.base_price and trips.old_price from each trip's single default package
UPDATE public.trips t
SET
  base_price = GREATEST(0, COALESCE(tp.price, 0)),
  old_price = CASE WHEN tp.old_price IS NOT NULL AND tp.old_price > 0 THEN tp.old_price ELSE NULL END
FROM public.trip_packages tp
WHERE tp.trip_id = t.id
  AND tp.is_default = TRUE
  AND (
    t.base_price IS DISTINCT FROM GREATEST(0, COALESCE(tp.price, 0))
    OR t.old_price IS DISTINCT FROM (
      CASE WHEN tp.old_price IS NOT NULL AND tp.old_price > 0 THEN tp.old_price ELSE NULL END
    )
  );
