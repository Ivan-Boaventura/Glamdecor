import { Router } from 'express';
import multer from 'multer';
import { db, getContent, setContent } from '../db.js';
import { processImage, imageUrls } from '../images.js';
import { fail, wrap } from '../http.js';

const r = Router();
const KEYS = ['hero', 'about', 'services', 'testimonials', 'contacts', 'settings'];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

r.get('/', (req, res) => {
  const out = {};
  for (const k of KEYS) out[k] = getContent(k);
  if (out.hero?.image_id) {
    const img = db.prepare('SELECT file FROM images WHERE id = ?').get(out.hero.image_id);
    out.hero.image = img ? imageUrls(img.file) : null;
  }
  res.json(out);
});

r.put('/:key', (req, res) => {
  if (!KEYS.includes(req.params.key)) throw fail(404, 'Secção desconhecida.');
  const { image, ...value } = req.body ?? {};
  setContent(req.params.key, req.params.key === 'hero' ? value : req.body);
  res.json({ ok: true });
});

// Imagens soltas da landing (hero, sobre) — não pertencem a um projeto.
r.post('/images', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw fail(400, 'Nenhum ficheiro recebido.');
  let processed;
  try { processed = await processImage(req.file.buffer); }
  catch (e) { throw fail(400, e.message); }
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO images (file, original_name, width, height, bytes) VALUES (?, ?, ?, ?, ?)'
  ).run(processed.file, req.file.originalname, processed.width, processed.height, req.file.size);
  res.json({ id: Number(lastInsertRowid), urls: imageUrls(processed.file) });
}));

export default r;
