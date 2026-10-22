import { Router } from 'express';
import multer from 'multer';
import { db } from '../db.js';
import { processImage, removeImageFiles, imageUrls } from '../images.js';
import { fail, pick, updateRow, wrap } from '../http.js';

const r = Router();
const FIELDS = ['name', 'ref', 'category', 'unit', 'price', 'description', 'active'];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
// Fotos de catálogo podem ser mais pequenas que as do portfólio.
const PRODUCT_MIN_SIDE = 600;

const SELECT = `SELECT p.*, i.file AS image_file FROM products p LEFT JOIN images i ON i.id = p.image_id`;
const serialize = ({ image_file, ...p }) => ({ ...p, active: !!p.active, image: imageUrls(image_file) });

const load = id => {
  const p = db.prepare(`${SELECT} WHERE p.id = ?`).get(id);
  if (!p) throw fail(404, 'Produto não encontrado.');
  return serialize(p);
};

function clean(body) {
  const data = pick(body || {}, FIELDS);
  if ('name' in data && !String(data.name).trim()) throw fail(400, 'O produto precisa de um nome.');
  if ('price' in data) {
    data.price = Number(data.price);
    if (!Number.isFinite(data.price) || data.price < 0) throw fail(400, 'Preço inválido.');
  }
  if ('ref' in data) data.ref = String(data.ref || '').trim() || null;
  if ('active' in data) data.active = data.active ? 1 : 0;
  return data;
}

function guardRef(ref, id = 0) {
  if (ref && db.prepare('SELECT 1 FROM products WHERE ref = ? AND id != ?').get(ref, id)) {
    throw fail(409, `Já existe um produto com a referência ${ref}.`);
  }
}

function dropImage(imageId) {
  if (!imageId) return;
  const img = db.prepare('SELECT file FROM images WHERE id = ?').get(imageId);
  db.prepare('DELETE FROM images WHERE id = ?').run(imageId);
  if (img) removeImageFiles(img.file);
}

r.get('/', (req, res) => {
  const rows = db.prepare(`${SELECT} ORDER BY p.active DESC, p.category COLLATE NOCASE, p.name COLLATE NOCASE`).all();
  res.json(rows.map(serialize));
});

r.post('/', (req, res) => {
  const data = clean(req.body);
  if (!data.name) throw fail(400, 'O produto precisa de um nome.');
  guardRef(data.ref);
  const { lastInsertRowid } = db.prepare('INSERT INTO products (name) VALUES (?)').run(String(data.name).trim());
  updateRow(db, 'products', lastInsertRowid, data);
  res.status(201).json(load(lastInsertRowid));
});

r.put('/:id', (req, res) => {
  const p = load(req.params.id);
  const data = clean(req.body);
  guardRef(data.ref, p.id);
  updateRow(db, 'products', p.id, data);
  res.json(load(p.id));
});

r.post('/:id/image', upload.single('file'), wrap(async (req, res) => {
  const p = load(req.params.id);
  if (!req.file) throw fail(400, 'Nenhum ficheiro recebido.');
  let out;
  try { out = await processImage(req.file.buffer, { minSide: PRODUCT_MIN_SIDE }); }
  catch (e) { throw fail(400, e.message); }
  const { lastInsertRowid } = db.prepare('INSERT INTO images (file, original_name, width, height, bytes) VALUES (?, ?, ?, ?, ?)')
    .run(out.file, req.file.originalname, out.width, out.height, req.file.size);
  dropImage(p.image_id);
  updateRow(db, 'products', p.id, { image_id: lastInsertRowid });
  res.json(load(p.id));
}));

r.delete('/:id/image', (req, res) => {
  const p = load(req.params.id);
  dropImage(p.image_id);
  updateRow(db, 'products', p.id, { image_id: null });
  res.json(load(p.id));
});

r.delete('/:id', (req, res) => {
  const p = load(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(p.id);
  dropImage(p.image_id);
  res.json({ ok: true });
});

export default r;
