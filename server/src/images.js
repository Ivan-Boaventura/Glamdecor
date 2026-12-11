import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, UPLOAD_DIR } from './db.js';

// Variantes geradas no servidor a partir do original (o cliente nunca redimensiona).
export const VARIANTS = {
  lg: { width: 2400, height: 2400, fit: 'inside' },
  '3x2': { width: 1600, height: 1067, fit: 'cover' },
  '4x5': { width: 1200, height: 1500, fit: 'cover' },
  thumb: { width: 480, height: 320, fit: 'cover' }
};

export const MIN_SIDE = Number(process.env.MIN_IMAGE_SIDE || 1600);

for (const v of Object.keys(VARIANTS)) fs.mkdirSync(path.join(UPLOAD_DIR, v), { recursive: true });

export async function processImage(buffer, { minSide = MIN_SIDE } = {}) {
  const img = sharp(buffer, { failOn: 'error' }).rotate();
  const meta = await img.metadata();
  if (!['jpeg', 'webp', 'png'].includes(meta.format)) {
    throw new Error('Formato não suportado. Use JPG, WebP ou PNG.');
  }
  // rotate() aplica a orientação EXIF; as dimensões reais podem trocar.
  const swapped = meta.orientation && meta.orientation >= 5;
  const width = swapped ? meta.height : meta.width;
  const height = swapped ? meta.width : meta.height;
  if (Math.max(width, height) < minSide) {
    throw new Error(`Imagem pequena demais (${width}×${height}). Mínimo ${minSide}px no lado maior.`);
  }

  const file = crypto.randomBytes(10).toString('hex') + '.webp';
  await Promise.all(Object.entries(VARIANTS).map(([name, opt]) =>
    sharp(buffer).rotate()
      .resize({ ...opt, position: sharp.strategy.attention, withoutEnlargement: opt.fit === 'inside' })
      .webp({ quality: name === 'thumb' ? 72 : 82 })
      .toFile(path.join(UPLOAD_DIR, name, file))
  ));
  return { file, width, height };
}

export function removeImageFiles(file) {
  for (const v of Object.keys(VARIANTS)) fs.rm(path.join(UPLOAD_DIR, v, file), { force: true }, () => {});
}

export function imageUrls(file) {
  if (!file) return null;
  return Object.fromEntries(Object.keys(VARIANTS).map(v => [v, `/uploads/${v}/${file}`]));
}

/** Junta os URLs da imagem (image_id) a uma secção de conteúdo. */
export function withImage(section) {
  if (!section?.image_id) return section && { ...section, image: null };
  const img = db.prepare('SELECT file FROM images WHERE id = ?').get(section.image_id);
  return { ...section, image: img ? imageUrls(img.file) : null };
}
