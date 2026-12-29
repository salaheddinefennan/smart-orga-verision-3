export const PRESET_DEPARTURE_CITIES = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Kénitra',
  'Mohammedia',
  'Fès',
  'Meknès',
] as const;

export const DEFAULT_CANCELLATION_POLICY = [
  'Pour toute annulation effectuée plus de 15 jours avant la date du départ, le remboursement est total (100 %).',
  'Pour toute annulation effectuée entre 7 et 15 jours avant le départ, un remboursement de 50 % du montant versé sera effectué.',
  'Pour toute annulation ou réservation effectuée moins de 7 jours avant le départ, aucun remboursement ne sera possible.',
  'En cas d’annulation par l’organisateur, le montant total sera remboursé au participant.',
].join('\n\n');

/**
 * Splits a persisted departure_cities string (e.g. "Casablanca · Rabat · Tanger")
 * into a deduplicated array preserving original display casing.
 */
export function parseDepartureCities(raw: string | undefined | null): string[] {
  const input = String(raw ?? '').trim();
  if (!input) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of input.split(/[·•,;|/]+/)) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * Formats an ordered list of departure cities back into the stored string format.
 * Returns '' when no city is selected.
 */
export function formatDepartureCities(cities: string[]): string {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of cities) {
    const city = String(raw ?? '').trim();
    if (!city) continue;
    const key = city.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(city);
  }
  return cleaned.join(' · ');
}

interface LegacyItineraryDayLike {
  title?: string | null;
  description?: string | null;
  activities?: string[] | null;
}

/**
 * Converts existing trip_itinerary_days rows into plain multi-line text
 * so legacy trips keep all their saved program details in the new single field.
 * Never invents headings or text when empty.
 */
export function formatLegacyItineraryDaysToText(days: LegacyItineraryDayLike[]): string {
  if (!Array.isArray(days) || days.length === 0) return '';
  const blocks: string[] = [];
  for (const day of days) {
    const lines: string[] = [];
    const title = String(day?.title ?? '').trim();
    const description = String(day?.description ?? '').trim();
    const activities = Array.isArray(day?.activities)
      ? day.activities.map((a) => String(a ?? '').trim()).filter(Boolean)
      : [];
    if (title) lines.push(title);
    if (description) lines.push(description);
    for (const act of activities) {
      lines.push(`- ${act}`);
    }
    if (lines.length > 0) {
      blocks.push(lines.join('\n'));
    }
  }
  return blocks.join('\n\n');
}
