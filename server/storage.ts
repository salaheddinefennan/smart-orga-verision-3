import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getUploadDir } from './db.ts';
import { getStorageBucketName, getSupabaseAdmin } from './supabase.ts';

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

export async function processAndStoreImages(
  files: Array<{ buffer: Buffer; originalname: string }>
): Promise<UploadedImageResult[]> {
  const supabase = getSupabaseAdmin();
  const bucket = getStorageBucketName();
  const uploadDir = getUploadDir();
  const results: UploadedImageResult[] = [];

  for (const file of files) {
    const id = crypto.randomBytes(8).toString('hex');
    const baseName = `${Date.now()}_${id}`;
    const urls: Record<string, string> = {};

    for (const v of VARIANTS) {
      const filename = `${baseName}_${v.suffix}.webp`;
      const webpBuffer = await sharp(file.buffer)
        .rotate()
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
          throw new Error(`Échec de l'envoi vers Supabase Storage : ${error.message}`);
        }
        const { data: pub } = supabase.storage.from(bucket).getPublicUrl(storagePath);
        urls[v.suffix] = pub.publicUrl;
      } else {
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        const resolved = path.resolve(uploadDir, filename);
        if (!resolved.startsWith(uploadDir + path.sep)) {
          throw new Error('Chemin de fichier invalide.');
        }
        await fs.promises.writeFile(resolved, webpBuffer);
        urls[v.suffix] = `/uploads/${filename}`;
      }
    }

    results.push({
      url_thumb: urls.thumb,
      url_card: urls.card,
      url_large: urls.large,
      alt_text: path.parse(file.originalname).name.replace(/[-_]+/g, ' '),
    });
  }

  return results;
}
