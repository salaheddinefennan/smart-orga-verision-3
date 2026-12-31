import type { TripImage } from '../types/travel';

/**
 * Dimension maximale envoyée depuis mobile.
 * Supérieure à la plus grande variante serveur (1440px WebP) afin de préserver
 * une qualité maximale tout en réduisant drastiquement la RAM et le poids réseau.
 */
const MAX_MOBILE_EDGE_PX = 1600;
const MAX_MOBILE_SOURCE_BYTES = 35 * 1024 * 1024;
const SKIP_RESIZE_MAX_BYTES = 900 * 1024;
const TARGET_UPLOAD_MAX_BYTES = 3.6 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 45_000;

const SUPPORTED_EXT_RE = /\.(jpe?g|png|webp|avif)$/i;
const HEIC_EXT_RE = /\.(heic|heif)$/i;

const HEIC_MIME_SET = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]);

export type MobileImageKind = 'jpeg' | 'png' | 'webp' | 'avif' | 'heic' | 'unknown';

export interface MobileUploadFailure {
  id: string;
  file: File;
  fileName: string;
  reason: string;
}

export interface MobileUploadProgress {
  current: number;
  total: number;
  fileName: string;
  phase: 'preparing' | 'uploading';
  percent: number;
}

export function detectMobileImageKind(file: File): MobileImageKind {
  const mime = (file.type || '').toLowerCase().trim();
  const name = (file.name || '').toLowerCase().trim();

  if (HEIC_MIME_SET.has(mime) || HEIC_EXT_RE.test(name)) return 'heic';
  if (mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/pjpeg' || /\.jpe?g$/.test(name)) {
    return 'jpeg';
  }
  if (mime === 'image/png' || mime === 'image/x-png' || /\.png$/.test(name)) {
    return 'png';
  }
  if (mime === 'image/webp' || /\.webp$/.test(name)) {
    return 'webp';
  }
  if (mime === 'image/avif' || /\.avif$/.test(name)) {
    return 'avif';
  }
  if (mime.startsWith('image/')) {
    return 'unknown';
  }
  if ((!mime || mime === 'application/octet-stream') && SUPPORTED_EXT_RE.test(name)) {
    if (/\.png$/.test(name)) return 'png';
    if (/\.webp$/.test(name)) return 'webp';
    if (/\.avif$/.test(name)) return 'avif';
    return 'jpeg';
  }
  return 'unknown';
}

export function formatBytesShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Ko';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

function replaceFileExtension(fileName: string, nextExt: string): string {
  const clean = (fileName || 'photo').trim();
  const dotIdx = clean.lastIndexOf('.');
  const base = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  const safeBase = base.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '') || 'photo';
  return `${safeBase}.${nextExt}`;
}

function computeScaledDimensions(
  width: number,
  height: number,
  maxEdge: number
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longest = Math.max(safeW, safeH);
  if (longest <= maxEdge) {
    return { width: safeW, height: safeH };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function releaseCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore cleanup errors
  }
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImageSafely(file: File): Promise<DecodedSource | null> {
  // 1. Chemin prioritaire : createImageBitmap (décodage hors thread principal + EXIF auto)
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        bitmap = null;
      }
    }
    if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
      const ref = bitmap;
      return {
        source: ref,
        width: ref.width,
        height: ref.height,
        cleanup: () => {
          try {
            ref.close();
          } catch {
            // Ignore close errors
          }
        },
      };
    }
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // Ignore close errors
      }
    }
  }

  // 2. Repli compatible Safari / WebView anciens : HTMLImageElement + ObjectURL révoqué immédiatement
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = 'async';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode_failed'));
      el.src = objectUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      URL.revokeObjectURL(objectUrl);
      return null;
    }
    return {
      source: img,
      width,
      height,
      cleanup: () => {
        try {
          img.src = '';
        } catch {
          // Ignore
        }
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore
        }
      },
    };
  } catch {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Ignore
    }
    return null;
  }
}

/**
 * Redimensionne et compresse une image côté client sur smartphone avant l'envoi
 * vers `/api/admin/upload`, en libérant immédiatement la mémoire (bitmap, canvas, blob URL).
 */
export async function prepareMobileImageFile(file: File): Promise<File> {
  if (!file || typeof file !== 'object') {
    throw new Error('Fichier image invalide.');
  }
  if (file.size === 0) {
    throw new Error(`Le fichier « ${file.name || 'image'} » est vide.`);
  }
  if (file.size > MAX_MOBILE_SOURCE_BYTES) {
    throw new Error(
      `Image trop volumineuse (${formatBytesShort(file.size)}). Limite : 35 Mo.`
    );
  }

  const kind = detectMobileImageKind(file);
  if (kind === 'unknown') {
    throw new Error(
      'Format non supporté. Utilisez JPG, PNG, WebP ou AVIF.'
    );
  }

  const decoded = await decodeImageSafely(file);
  if (!decoded) {
    if (kind === 'heic') {
      throw new Error(
        'Format HEIC non pris en charge par ce navigateur. Convertissez la photo en JPG ou PNG.'
      );
    }
    // Pour AVIF ou format standard si décodage canvas indisponible mais poids raisonnable :
    // laisser le serveur Sharp tenter la conversion WebP multi-tailles.
    if (file.size <= TARGET_UPLOAD_MAX_BYTES) {
      return file;
    }
    throw new Error(
      `Impossible de lire cette image (${formatBytesShort(file.size)}). Essayez un fichier JPG ou PNG plus léger.`
    );
  }

  let canvas: HTMLCanvasElement | null = null;
  try {
    const longest = Math.max(decoded.width, decoded.height);
    const canSkipReencode =
      kind !== 'heic' &&
      longest <= MAX_MOBILE_EDGE_PX &&
      file.size <= SKIP_RESIZE_MAX_BYTES;

    if (canSkipReencode) {
      return file;
    }

    const target = computeScaledDimensions(decoded.width, decoded.height, MAX_MOBILE_EDGE_PX);
    canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d', { alpha: kind === 'png' || kind === 'webp' });
    if (!ctx) {
      if (kind !== 'heic' && file.size <= TARGET_UPLOAD_MAX_BYTES) {
        return file;
      }
      throw new Error('Mémoire insuffisante pour optimiser cette photo.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, target.width, target.height);

    // Conserver PNG uniquement s'il reste léger (pour préserver une éventuelle transparence)
    if (kind === 'png') {
      const pngBlob = await canvasToBlobAsync(canvas, 'image/png');
      if (pngBlob && pngBlob.size <= 2.4 * 1024 * 1024) {
        return new File([pngBlob], replaceFileExtension(file.name, 'png'), {
          type: 'image/png',
          lastModified: Date.now(),
        });
      }
    }

    // Compression progressive JPEG (universelle sur iOS/Android, jamais de fallback PNG géant)
    const qualities = [0.86, 0.76, 0.66];
    let bestBlob: Blob | null = null;
    for (const q of qualities) {
      const candidate = await canvasToBlobAsync(canvas, 'image/jpeg', q);
      if (!candidate) continue;
      bestBlob = candidate;
      if (candidate.size <= TARGET_UPLOAD_MAX_BYTES) {
        break;
      }
    }

    if (!bestBlob || bestBlob.size === 0) {
      if (kind !== 'heic' && file.size <= TARGET_UPLOAD_MAX_BYTES) {
        return file;
      }
      throw new Error("Échec de l'optimisation de la photo sur ce téléphone.");
    }

    // Si encore trop lourde (ex: image ultra-détaillée), réduire légèrement à 1280px
    if (bestBlob.size > TARGET_UPLOAD_MAX_BYTES && Math.max(target.width, target.height) > 1280) {
      const smaller = computeScaledDimensions(target.width, target.height, 1280);
      canvas.width = smaller.width;
      canvas.height = smaller.height;
      const smallCtx = canvas.getContext('2d');
      if (smallCtx) {
        smallCtx.imageSmoothingEnabled = true;
        smallCtx.imageSmoothingQuality = 'high';
        smallCtx.drawImage(decoded.source, 0, 0, smaller.width, smaller.height);
        const smallBlob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.74);
        if (smallBlob && smallBlob.size > 0 && smallBlob.size < bestBlob.size) {
          bestBlob = smallBlob;
        }
      }
    }

    if (bestBlob.size > TARGET_UPLOAD_MAX_BYTES) {
      throw new Error(
        `Photo encore trop lourde après optimisation (${formatBytesShort(bestBlob.size)}).`
      );
    }

    return new File([bestBlob], replaceFileExtension(file.name, 'jpg'), {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } finally {
    releaseCanvas(canvas);
    decoded.cleanup();
  }
}

export async function uploadSingleTripImageFile(params: {
  file: File;
  adminToken: string;
  signal?: AbortSignal;
}): Promise<TripImage> {
  const { file, adminToken, signal } = params;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      throw new Error('Importation annulée.');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, UPLOAD_TIMEOUT_MS);

  try {
    const fd = new FormData();
    fd.append('files', file);

    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: fd,
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    let data: { error?: unknown; images?: unknown } | null = null;
    if (contentType.includes('application/json')) {
      try {
        const parsed = await res.json();
        data = parsed && typeof parsed === 'object' ? (parsed as { error?: unknown; images?: unknown }) : null;
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      const serverMessage =
        data && typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : '';
      if (res.status === 413) {
        throw new Error(
          serverMessage || 'Image trop volumineuse pour le serveur. Essayez une photo plus légère.'
        );
      }
      if (res.status === 401) {
        throw new Error('Session expirée. Veuillez vous reconnecter au Dashboard.');
      }
      throw new Error(
        serverMessage || `Échec du téléversement (erreur ${res.status}).`
      );
    }

    const images = data && Array.isArray(data.images) ? (data.images as TripImage[]) : [];
    if (!images[0] || (!images[0].url_card && !images[0].url_large)) {
      throw new Error('Réponse serveur invalide après le téléversement.');
    }
    return images[0];
  } catch (err) {
    if (timedOut) {
      throw new Error('Délai dépassé (connexion lente). Appuyez sur Réessayer.');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Importation annulée.');
    }
    if (err instanceof Error && err.message) {
      throw err;
    }
    throw new Error('Erreur réseau lors du téléversement.');
  } finally {
    window.clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
