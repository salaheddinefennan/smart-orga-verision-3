import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp, { type OutputInfo } from 'sharp';
import { getUploadDir } from './db.ts';
import { getStorageBucketName, getSupabaseAdmin, getSupabaseUrl } from './supabase.ts';

export interface UploadedImageResult {
  url_thumb: string;
  url_card: string;
  url_large: string;
  alt_text: string;
}

const VARIANTS: Array<{ suffix: 'thumb' | 'card' | 'large'; width: number; quality: number }> = [
  { suffix: 'thumb', width: 360, quality: 78 },
  { suffix: 'card', width: 760, quality: 82 },
  { suffix: 'large', width: 1440, quality: 85 },
];

const SAFE_MEDIA_PATH_RE = /^media\/[a-zA-Z0-9._-]+\.(webp|jpg|jpeg|png|avif)$/i;
const VARIANT_PATH_RE = /^media\/(.+)_(thumb|card|large)\.webp$/i;

/**
 * Extrait un chemin Storage UNIQUEMENT si l'URL appartient strictement
 * au projet Supabase courant et au bucket configuré (al-tougha-media).
 * Retourne null pour toute URL externe ou chemin local (/src/assets/...).
 */
export function extractOwnedStoragePath(rawUrl: string | null | undefined): string | null {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url) return null;

  const supabaseUrl = getSupabaseUrl().replace(/\/+$/, '');
  const bucket = getStorageBucketName();
  if (!supabaseUrl || !bucket) return null;

  const prefix = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;
  if (!url.startsWith(prefix)) return null;

  const relativePath = decodeURIComponent(url.slice(prefix.length).split('?')[0] ?? '');
  if (!relativePath || relativePath.includes('..') || relativePath.includes('\\')) return null;
  if (!SAFE_MEDIA_PATH_RE.test(relativePath)) return null;
  return relativePath;
}

function getBaseMediaKey(storagePath: string): string | null {
  const match = storagePath.match(VARIANT_PATH_RE);
  return match ? `media/${match[1]}` : null;
}

function expandVariantPaths(storagePath: string): string[] {
  const baseKey = getBaseMediaKey(storagePath);
  if (!baseKey) return [storagePath];
  return [`${baseKey}_thumb.webp`, `${baseKey}_card.webp`, `${baseKey}_large.webp`];
}

const MAX_INPUT_PIXELS = 120_000_000;
const MAX_BASE_WIDTH = 1440;

function formatSharpError(err: unknown, originalName: string): Error {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  const ext = path.extname(originalName || '').toLowerCase();

  if (lower.includes('pixel limit') || lower.includes('exceeds pixel limit')) {
    return new Error(
      `Résolution d'image trop élevée (${originalName}). Veuillez réduire la photo avant de l'importer.`
    );
  }
  if (
    ext === '.heic' ||
    ext === '.heif' ||
    lower.includes('hevc') ||
    lower.includes('heic') ||
    lower.includes('unsupported image format')
  ) {
    return new Error(
      `Format non supporté (${originalName}). Veuillez utiliser JPG, PNG, WebP ou AVIF.`
    );
  }
  if (lower.includes('corrupt') || lower.includes('premature end') || lower.includes('bad seek')) {
    return new Error(
      `Fichier image invalide ou endommagé (${originalName}).`
    );
  }
  if (err instanceof Error && err.message.startsWith("Échec de l'envoi")) {
    return err;
  }
  return new Error(
    err instanceof Error && err.message
      ? err.message
      : `Impossible de traiter l'image (${originalName}).`
  );
}

export async function processAndStoreImages(
  files: Array<{ buffer: Buffer; originalname: string }>
): Promise<UploadedImageResult[]> {
  const supabase = getSupabaseAdmin();
  const bucket = getStorageBucketName();
  const uploadDir = getUploadDir();
  const results: UploadedImageResult[] = [];
  // Traiter de la plus grande à la plus petite variante afin de libérer la mémoire immédiatement
  const orderedVariants = [...VARIANTS].sort((a, b) => b.width - a.width);

  for (const file of files) {
    const id = crypto.randomBytes(8).toString('hex');
    const baseName = `${Date.now()}_${id}`;
    const uploadedPaths: string[] = [];
    let masterRaw: { data: Buffer; info: OutputInfo } | null = null;

    try {
      // Un seul décodage + rotation EXIF + plafonnement à 1440px (au lieu de 3 décodages parallèles)
      masterRaw = await sharp(file.buffer, {
        limitInputPixels: MAX_INPUT_PIXELS,
        sequentialRead: true,
        failOn: 'none',
      })
        .rotate()
        .resize({ width: MAX_BASE_WIDTH, withoutEnlargement: true })
        .raw()
        .toBuffer({ resolveWithObject: true });

      const urlMap: Partial<Record<'thumb' | 'card' | 'large', string>> = {};

      for (const v of orderedVariants) {
        const filename = `${baseName}_${v.suffix}.webp`;
        let webpBuffer: Buffer | null = await sharp(masterRaw.data, {
          raw: {
            width: masterRaw.info.width,
            height: masterRaw.info.height,
            channels: masterRaw.info.channels,
          },
          limitInputPixels: MAX_INPUT_PIXELS,
        })
          .resize({ width: v.width, withoutEnlargement: true })
          .webp({ quality: v.quality })
          .toBuffer();

        if (supabase) {
          const storagePath = `media/${filename}`;
          const { error } = await supabase.storage
            .from(bucket)
            .upload(storagePath, webpBuffer, {
              contentType: 'image/webp',
              cacheControl: '31536000',
              upsert: false,
            });
          if (error) {
            throw new Error(`Échec de l'envoi vers Supabase Storage (${bucket}) : ${error.message}`);
          }
          uploadedPaths.push(storagePath);
          const { data: pub } = supabase.storage.from(bucket).getPublicUrl(storagePath);
          if (!pub?.publicUrl) {
            throw new Error(`URL publique introuvable après l'envoi vers ${bucket}.`);
          }
          urlMap[v.suffix] = pub.publicUrl;
        } else {
          if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
          }
          const resolved = path.resolve(uploadDir, filename);
          if (!resolved.startsWith(uploadDir + path.sep)) {
            throw new Error('Chemin de fichier invalide.');
          }
          await fs.promises.writeFile(resolved, webpBuffer);
          urlMap[v.suffix] = `/uploads/${filename}`;
        }

        // Libérer explicitement le buffer WebP de la variante avant la suivante
        webpBuffer = null;
      }

      results.push({
        url_thumb: urlMap.thumb ?? '',
        url_card: urlMap.card ?? '',
        url_large: urlMap.large ?? '',
        alt_text: path.parse(file.originalname || 'photo').name.replace(/[-_]+/g, ' '),
      });
    } catch (err) {
      // Nettoie les variantes déjà téléversées pour ce fichier en cas d'échec partiel
      if (supabase && uploadedPaths.length > 0) {
        try {
          await supabase.storage.from(bucket).remove(uploadedPaths);
        } catch (cleanupErr) {
          console.warn('[SMART ORGA] Échec du nettoyage partiel Storage :', cleanupErr);
        }
      }
      throw formatSharpError(err, file.originalname || 'image');
    } finally {
      masterRaw = null;
    }
  }

  return results;
}

/**
 * Supprime UNIQUEMENT les fichiers appartenant à SMART ORGA dans Supabase Storage
 * qui ne sont plus référencés dans AUCUNE table de la base de données.
 * Ne jette jamais d'exception afin de ne pas casser une opération DB déjà validée.
 */
export async function removeUnreferencedStorageUrls(
  candidateUrls: Array<string | null | undefined>
): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];

  const candidateBasePaths = new Set<string>();
  const candidateExactPaths = new Set<string>();
  for (const raw of candidateUrls) {
    const owned = extractOwnedStoragePath(raw);
    if (!owned) continue;
    candidateExactPaths.add(owned);
    const baseKey = getBaseMediaKey(owned);
    if (baseKey) {
      candidateBasePaths.add(baseKey);
    }
  }
  if (candidateExactPaths.size === 0) return [];

  try {
    const [siteRes, homeRes, catRes, imgRes, dayRes, teamRes, testRes, igRes] = await Promise.all([
      supabase.from('site_settings').select('logo_url'),
      supabase.from('homepage_settings').select('mobile_hero_image_url'),
      supabase.from('trip_categories').select('image_url'),
      supabase.from('trip_images').select('url_thumb, url_card, url_large'),
      supabase.from('trip_itinerary_days').select('image_url'),
      supabase.from('team_members').select('photo_url'),
      supabase.from('testimonials').select('photo_url'),
      supabase.from('instagram_posts').select('image_url'),
    ]);

    const isMissingMobileHeroCol = (() => {
      const err = homeRes.error;
      if (!err) return false;
      const code = String(err.code ?? '');
      const msg = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
      return (code === '42703' || code === 'PGRST204') && msg.includes('mobile_hero_image_url');
    })();

    const isMissingTestimonialPhotoCol = (() => {
      const err = testRes.error;
      if (!err) return false;
      const code = String(err.code ?? '');
      const msg = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
      return (code === '42703' || code === 'PGRST204') && msg.includes('photo_url');
    })();

    const refError =
      siteRes.error ||
      (isMissingMobileHeroCol ? null : homeRes.error) ||
      catRes.error ||
      imgRes.error ||
      dayRes.error ||
      teamRes.error ||
      (isMissingTestimonialPhotoCol ? null : testRes.error) ||
      igRes.error;
    if (refError) {
      // Par sécurité absolue : ne supprimer aucun fichier si la vérification des références échoue
      console.warn(
        '[SMART ORGA] Nettoyage Storage ignoré (impossible de vérifier toutes les références) :',
        refError.message
      );
      return [];
    }

    const activeExact = new Set<string>();
    const activeBases = new Set<string>();
    const registerRef = (url: unknown) => {
      const p = extractOwnedStoragePath(typeof url === 'string' ? url : '');
      if (!p) return;
      activeExact.add(p);
      const base = getBaseMediaKey(p);
      if (base) activeBases.add(base);
    };

    for (const r of siteRes.data ?? []) registerRef(r.logo_url);
    if (!isMissingMobileHeroCol) {
      for (const r of homeRes.data ?? []) registerRef((r as Record<string, unknown>).mobile_hero_image_url);
    }
    for (const r of catRes.data ?? []) registerRef(r.image_url);
    for (const r of imgRes.data ?? []) {
      registerRef(r.url_thumb);
      registerRef(r.url_card);
      registerRef(r.url_large);
    }
    for (const r of dayRes.data ?? []) registerRef(r.image_url);
    for (const r of teamRes.data ?? []) registerRef(r.photo_url);
    if (!isMissingTestimonialPhotoCol) {
      for (const r of testRes.data ?? []) registerRef((r as Record<string, unknown>).photo_url);
    }
    for (const r of igRes.data ?? []) registerRef(r.image_url);

    const toDelete = new Set<string>();
    for (const p of candidateExactPaths) {
      const base = getBaseMediaKey(p);
      if (base) {
        if (!activeBases.has(base)) {
          for (const variant of expandVariantPaths(p)) {
            if (!activeExact.has(variant)) toDelete.add(variant);
          }
        }
      } else if (!activeExact.has(p)) {
        toDelete.add(p);
      }
    }

    const paths = Array.from(toDelete);
    if (paths.length === 0) return [];

    const bucket = getStorageBucketName();
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) {
      console.warn('[SMART ORGA] Échec de suppression Storage :', error.message);
      return [];
    }
    return paths;
  } catch (err) {
    console.warn('[SMART ORGA] Exception lors du nettoyage Storage :', err);
    return [];
  }
}
