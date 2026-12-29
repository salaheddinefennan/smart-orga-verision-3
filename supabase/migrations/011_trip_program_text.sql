-- Migration 011 : Ajout du champ texte libre "program_text" sur la table trips
-- Permet de saisir le programme complet d'un voyage dans une seule zone de texte
-- tout en conservant intacte la table historique trip_itinerary_days.

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS program_text TEXT NOT NULL DEFAULT '';

-- Reprise non destructive des programmes existants (uniquement si program_text est vide).
-- Aucun titre automatique n'est ajouté et aucune donnée existante n'est supprimée.
UPDATE public.trips t
SET program_text = src.combined
FROM (
  SELECT
    d.trip_id,
    string_agg(
      trim(
        concat_ws(
          E'\n',
          NULLIF(trim(d.title), ''),
          NULLIF(trim(d.description), ''),
          CASE
            WHEN jsonb_typeof(d.activities) = 'array' AND jsonb_array_length(d.activities) > 0 THEN (
              SELECT string_agg('- ' || a.value, E'\n')
              FROM jsonb_array_elements_text(d.activities) AS a(value)
              WHERE trim(a.value) <> ''
            )
            ELSE NULL
          END
        )
      ),
      E'\n\n'
      ORDER BY d.day_number ASC, d.id ASC
    ) AS combined
  FROM public.trip_itinerary_days d
  GROUP BY d.trip_id
) AS src
WHERE t.id = src.trip_id
  AND COALESCE(trim(t.program_text), '') = ''
  AND COALESCE(trim(src.combined), '') <> '';
