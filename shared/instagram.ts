const ALLOWED_INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
  'www.instagr.am',
]);

// Matches Instagram post/reel/tv/share/stories links, with optional username prefix
// e.g. /p/ABC123/, /reel/ABC123/, /smart_orga/p/ABC123/, /share/reel/ABC123/, /stories/user/123/
const INSTAGRAM_POST_PATH_RE =
  /^\/(?:[A-Za-z0-9._-]+\/)?(?:p|reel|reels|tv|share|stories)\/[A-Za-z0-9._-]+\/?/i;

// Matches short instagr.am links such as https://instagr.am/p/ABC123/ or https://instagr.am/ABC123
const SHORT_INSTAGR_AM_PATH_RE = /^\/[A-Za-z0-9._-]{5,}\/?$/;

export interface InstagramPostUrlValidation {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
}

/**
 * Validates an optional Instagram post URL.
 * Empty strings are valid (meaning the gallery image is not linked).
 * General profile/home URLs (e.g. https://instagram.com/smart_orga) are rejected
 * because each photo must link to its own specific Instagram publication.
 */
export function validateInstagramPostUrl(raw: string | undefined | null): InstagramPostUrlValidation {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: "L'URL de la publication Instagram est invalide.",
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: "Le lien Instagram doit commencer par https://.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalizedUrl: '',
      error: "L'URL de la publication Instagram est invalide.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_INSTAGRAM_HOSTS.has(host)) {
    return {
      valid: false,
      normalizedUrl: '',
      error: "Veuillez saisir un lien provenant d'Instagram (instagram.com).",
    };
  }

  const isShortHost = host === 'instagr.am' || host === 'www.instagr.am';
  const validPath =
    INSTAGRAM_POST_PATH_RE.test(parsed.pathname) ||
    (isShortHost && SHORT_INSTAGR_AM_PATH_RE.test(parsed.pathname));

  if (!validPath) {
    return {
      valid: false,
      normalizedUrl: '',
      error:
        "Veuillez saisir l'URL d'une publication Instagram précise (/p/..., /reel/..., /tv/... ou /share/...).",
    };
  }

  // Upgrade http:// to https:// cleanly without modifying path or query parameters
  const normalizedUrl =
    parsed.protocol === 'http:' ? `https://${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();

  return { valid: true, normalizedUrl };
}

/**
 * Returns a safe https:// Instagram publication URL for public rendering,
 * or '' when absent or invalid.
 */
export function getSafeInstagramPostUrl(raw: string | undefined | null): string {
  const result = validateInstagramPostUrl(raw);
  return result.valid ? result.normalizedUrl : '';
}
