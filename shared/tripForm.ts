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

export const DEFAULT_DURATION_DAYS = 3;
export const DEFAULT_DURATION_NIGHTS = 2;
export const DEFAULT_GROUP_MIN = 1;
export const DEFAULT_GROUP_MAX = 45;
export const DEFAULT_PACKAGE_NAME = 'NORMAL';

/**
 * Formats numeric days and nights into a natural French duration label.
 * Examples:
 * - (3, 2) => "3 jours / 2 nuits"
 * - (2, 1) => "2 jours / 1 nuit"
 * - (1, 0) => "1 jour"
 */
export function formatDurationLabel(days: number, nights: number): string {
  const safeDays = Math.max(1, Math.round(Number(days) || DEFAULT_DURATION_DAYS));
  const safeNights = Math.max(0, Math.round(Number(nights) || 0));
  const dayText = `${safeDays} ${safeDays > 1 ? 'jours' : 'jour'}`;
  if (safeNights === 0) return dayText;
  const nightText = `${safeNights} ${safeNights > 1 ? 'nuits' : 'nuit'}`;
  return `${dayText} / ${nightText}`;
}

/**
 * Parses common French duration strings back into numeric days and nights.
 * Returns null if the string uses an unsupported custom format.
 */
export function parseDurationLabel(
  raw: string | null | undefined
): { days: number; nights: number } | null {
  const input = String(raw ?? '').trim().toLowerCase();
  if (!input) return null;

  const bothMatch = input.match(
    /^(\d+)\s*(?:jours?|j)\s*(?:\/|-|et|,|\s)\s*(\d+)\s*(?:nuits?|n)\.?$/i
  );
  if (bothMatch) {
    const days = Number(bothMatch[1]);
    const nights = Number(bothMatch[2]);
    if (Number.isInteger(days) && days >= 1 && Number.isInteger(nights) && nights >= 0) {
      return { days, nights };
    }
  }

  const daysOnlyMatch = input.match(/^(\d+)\s*(?:jours?|j)\.?$/i);
  if (daysOnlyMatch) {
    const days = Number(daysOnlyMatch[1]);
    if (Number.isInteger(days) && days >= 1) {
      return { days, nights: 0 };
    }
  }

  return null;
}

/**
 * Formats minimum and maximum participant counts into a French group size label.
 * Examples:
 * - (1, 45) => "1 à 45 personnes"
 * - (1, 1) => "1 personne"
 * - (12, 12) => "12 personnes"
 */
export function formatParticipantsRange(min: number, max: number): string {
  const safeMin = Math.max(1, Math.round(Number(min) || DEFAULT_GROUP_MIN));
  const safeMax = Math.max(safeMin, Math.round(Number(max) || safeMin));
  if (safeMin === safeMax) {
    return `${safeMax} ${safeMax > 1 ? 'personnes' : 'personne'}`;
  }
  return `${safeMin} à ${safeMax} ${safeMax > 1 ? 'personnes' : 'personne'}`;
}

/**
 * Parses common participant range strings into numeric min/max bounds.
 * Returns null if the string uses an unsupported custom format.
 */
export function parseParticipantsRange(
  raw: string | null | undefined
): { min: number; max: number } | null {
  const input = String(raw ?? '').trim().toLowerCase();
  if (!input) return null;

  const rangeMatch = input.match(
    /^(\d+)\s*(?:à|a|-|–|—)\s*(\d+)(?:\s*(?:personnes?|pers\.?|participants?))?$/i
  );
  if (rangeMatch) {
    const first = Number(rangeMatch[1]);
    const second = Number(rangeMatch[2]);
    if (Number.isInteger(first) && first >= 1 && Number.isInteger(second) && second >= 1) {
      return { min: Math.min(first, second), max: Math.max(first, second) };
    }
  }

  const singleMatch = input.match(/^(\d+)(?:\s*(?:personnes?|pers\.?|participants?))?$/i);
  if (singleMatch) {
    const count = Number(singleMatch[1]);
    if (Number.isInteger(count) && count >= 1) {
      return { min: 1, max: count };
    }
  }

  return null;
}

export interface PackagePriceLike {
  price: number;
  old_price?: number | null;
  is_default?: boolean;
}

/**
 * Returns the single default package for a trip: the first row marked is_default,
 * otherwise the first package, or null when no packages exist.
 */
export function resolveDefaultPackage<T extends PackagePriceLike>(packages: T[]): T | null {
  if (!Array.isArray(packages) || packages.length === 0) return null;
  return packages.find((p) => Boolean(p.is_default)) ?? packages[0] ?? null;
}

/**
 * Computes authoritative base_price and old_price from the trip's default package,
 * falling back to legacy trip columns only when the trip has zero packages.
 */
export function computePriceFromPackages(
  packages: PackagePriceLike[],
  fallbackBasePrice: unknown,
  fallbackOldPrice: unknown
): { base_price: number; old_price: number | null } {
  const defPkg = resolveDefaultPackage(packages);
  if (defPkg) {
    const price = Math.max(0, Math.round(Number(defPkg.price) || 0));
    const oldNum = defPkg.old_price != null ? Math.round(Number(defPkg.old_price)) : null;
    return {
      base_price: price,
      old_price: oldNum != null && oldNum > 0 ? oldNum : null,
    };
  }
  const base = Math.max(0, Math.round(Number(fallbackBasePrice) || 0));
  const oldNum = fallbackOldPrice != null ? Math.round(Number(fallbackOldPrice)) : null;
  return {
    base_price: base,
    old_price: oldNum != null && oldNum > 0 ? oldNum : null,
  };
}

/**
 * Ensures strictly one package in a non-empty list has is_default = true.
 */
export function normalizeSingleDefaultPackage<T extends { is_default?: boolean }>(
  packages: T[]
): Array<T & { is_default: boolean }> {
  if (!Array.isArray(packages) || packages.length === 0) return [];
  const defaultIdx = packages.findIndex((p) => Boolean(p.is_default));
  const targetIdx = defaultIdx >= 0 ? defaultIdx : 0;
  return packages.map((pkg, idx) => ({
    ...pkg,
    is_default: idx === targetIdx,
  }));
}

