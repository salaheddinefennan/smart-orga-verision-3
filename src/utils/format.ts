import type { TripSummary } from '../types/travel';

export function formatMad(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')}`;
}

export function sanitizeHref(raw: string | null | undefined): string {
  if (!raw) return '#';
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return trimmed;
  }
  return '#';
}

export function buildWhatsAppUrl(
  rawPhone: string | undefined | null,
  message: string
): string | null {
  const digits = (rawPhone ?? '').replace(/[^\d]/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(rawPhone: string | undefined | null): string | null {
  const digits = (rawPhone ?? '').replace(/[^\d]/g, '');
  if (digits.length < 8) return null;
  return `tel:+${digits}`;
}

const RECENTLY_VIEWED_KEY = 'al_tougha_recent_trips_v1';

export function getRecentlyViewedTrips(): TripSummary[] {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TripSummary[]) : [];
  } catch {
    return [];
  }
}

export function pushRecentlyViewedTrip(trip: TripSummary): void {
  try {
    const existing = getRecentlyViewedTrips().filter((t) => t.id !== trip.id);
    const updated = [trip, ...existing].slice(0, 4);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
}

export function clearRecentlyViewedTrips(): void {
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function updatePageSeo(params: {
  title: string;
  description: string;
  jsonLd?: Record<string, unknown>;
}): void {
  document.title = params.title;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', params.description);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', params.title);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', params.description);
  const twTitle = document.querySelector('meta[name="twitter:title"]');
  if (twTitle) twTitle.setAttribute('content', params.title);
  const twDesc = document.querySelector('meta[name="twitter:description"]');
  if (twDesc) twDesc.setAttribute('content', params.description);

  const scriptId = 'al-tougha-jsonld';
  let script = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (params.jsonLd) {
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(params.jsonLd);
  } else if (script) {
    script.remove();
  }
}

/**
 * Applies display-only French non-breaking spaces to a trip title so punctuation
 * (:, /, –, —, spaced -, «, », &) and short connector words never break awkwardly
 * across lines (e.g. prevents a leading "/ Dar El Fallah" or orphan "du").
 * Does not modify stored Supabase text or inject manual line breaks.
 */
export function formatFrenchTripTitle(raw: string): string {
  if (!raw) return '';
  return raw
    // Keep punctuation and separators attached to the preceding word
    .replace(/\s+([:;?!»/–—]|-(?=\s))/g, '\u00A0$1')
    // Keep opening guillemet and ampersand attached to the following word
    .replace(/([«&])\s+/g, '$1\u00A0')
    // Keep short 1-2 letter French words attached to the following word (lookbehind handles pairs like "de la")
    .replace(/(?<=^|[\s\u00A0])(à|de|du|la|le|un|et|ou|au|en)\s+(?=\S)/gi, '$1\u00A0');
}

/**
 * Returns strictly mobile (< 768px, max-md:) Tailwind sizing & wrapping classes
 * adapted to the title's length while keeping Tablet and Desktop unchanged.
 */
export function getMobileTripDetailTitleClasses(raw: string): string {
  const len = (raw ?? '').trim().length;
  if (len <= 32) {
    return 'max-md:text-[clamp(1.375rem,6vw,1.625rem)] max-md:leading-[1.22] max-md:[text-wrap:balance]';
  }
  if (len <= 58) {
    return 'max-md:text-[clamp(1.1875rem,5vw,1.375rem)] max-md:leading-[1.28] max-md:[text-wrap:balance]';
  }
  return 'max-md:text-[clamp(1.0625rem,4.5vw,1.25rem)] max-md:leading-[1.3] max-md:[text-wrap:pretty]';
}

