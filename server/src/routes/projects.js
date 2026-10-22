import { Router } from 'express';
import multer from 'multer';
import { db, tx } from '../db.js';
import { processImage, removeImageFiles, imageUrls } from '../images.js';
import { fail, wrap, pick, updateRow } from '../http.js';

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 20 }
});

const FIELDS = ['title', 'category', 'place', 'year', 'area', 'description', 'status', 'featured', 'cover_image_id', 'position'];

export function serializeImage(i) {
  return { ...i, urls: imageUrls(i.file) };
}

function loadProject(id) {
  const p = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!p) throw fail(404, 'Projeto não encontrado.');
  const images = db.prepare('SELECT * FROM images WHERE project_id = ? ORDER BY position, id').all(id).map(serializeImage);
  const cover = images.find(i => i.id === p.cover_image_id) || images[0] || null;
  return { ...p, featured: !!p.featured, images, cover };
}

r.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, (SELECT COUNT(*) FROM images i WHERE i.project_id = p.id) AS image_count,
      COALESCE(
        (SELECT file FROM images WHERE id = p.cover_image_id),
        (SELECT file FROM images WHERE project_id = p.id ORDER BY position, id LIMIT 1)
      ) AS cover_file
    FROM projects p ORDER BY p.position, p.created_at DESC`).all();
  res.json(rows.map(p => ({ ...p, featured: !!p.featured, cover: imageUrls(p.cover_file) })));
});

r.get('/:id', (req, res) => res.json(loadProject(req.params.id)));

r.post('/', (req, res) => {
  const data = pick(req.body || {}, FIELDS);
  if (!data.title?.trim()) throw fail(400, 'O projeto precisa de um título.');
  const { lastInsertRowid } = db.prepare('INSERT INTO projects (title) VALUES (?)').run(data.title.trim());
  updateRow(db, 'projects', lastInsertRowid, { ...data, featured: data.featured ? 1 : 0 });
  res.status(201).json(loadProject(lastInsertRowid));
});

r.put('/:id', (req, res) => {
  const p = loadProject(req.params.id);
  const data = pick(req.body || {}, FIELDS);
  if ('featured' in data) data.featured = data.featured ? 1 : 0;
  if (data.status === 'publicado') {
    const missing = p.images.filter(i => !i.alt?.trim() || !i.caption?.trim());
    if (!p.images.length) throw fail(400, 'Carregue pelo menos uma fotografia antes de publicar.');
    if (missing.length) throw fail(400, `Faltam legenda ou texto alternativo em ${missing.length} fotografia(s).`);
  }
  updateRow(db, 'projects', p.id, data);
  res.json(loadProject(p.id));
});

r.delete('/:id', (req, res) => {
  const p = loadProject(req.params.id);
  tx(() => {
    db.prepare('DELETE FROM images WHERE project_id = ?').run(p.id);
    db.prepare('DELETE FROM projects WHERE id = ?').run(p.id);
  });
  p.images.forEach(i => removeImageFiles(i.file));
  res.json({ ok: true });
});

// Carregamento: cada ficheiro é validado e processado; os rejeitados voltam com o motivo.
r.post('/:id/images', upload.array('files', 20), wrap(async (req, res) => {
  const p = loadProject(req.params.id);
  let pos = p.images.length;
  const results = [];
  for (const f of req.files || []) {
    try {
      const { file, width, height } = await processImage(f.buffer);
      const { lastInsertRowid } = db.prepare(
        'INSERT INTO images (project_id, file, original_name, width, height, bytes, position) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(p.id, file, f.originalname, width, height, f.size, pos++);
      results.push({ name: f.originalname, ok: true, image: serializeImage(db.prepare('SELECT * FROM images WHERE id = ?').get(lastInsertRowid)) });
    } catch (e) {
      results.push({ name: f.originalname, ok: false, error: e.message });
    }
  }
  if (!p.cover_image_id) {
    const first = db.prepare('SELECT id FROM images WHERE project_id = ? ORDER BY position, id LIMIT 1').get(p.id);
    if (first) updateRow(db, 'projects', p.id, { cover_image_id: first.id });
  }
  res.json({ results, project: loadProject(p.id) });
}));

r.put('/:id/images/order', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const stmt = db.prepare('UPDATE images SET position = ? WHERE id = ? AND project_id = ?');
  tx(() => ids.forEach((id, i) => stmt.run(i, id, req.params.id)));
  res.json(loadProject(req.params.id));
});

r.put('/:id/images/:imageId', (req, res) => {
  const data = pick(req.body || {}, ['caption', 'alt']);
  const img = db.prepare('SELECT * FROM images WHERE id = ? AND project_id = ?').get(req.params.imageId, req.params.id);
  if (!img) throw fail(404, 'Fotografia não encontrada.');
  updateRow(db, 'images', img.id, data);
  res.json(serializeImage(db.prepare('SELECT * FROM images WHERE id = ?').get(img.id)));
});

r.delete('/:id/images/:imageId', (req, res) => {
  const img = db.prepare('SELECT * FROM images WHERE id = ? AND project_id = ?').get(req.params.imageId, req.params.id);
  if (!img) throw fail(404, 'Fotografia não encontrada.');
  db.prepare('DELETE FROM images WHERE id = ?').run(img.id);
  db.prepare('UPDATE projects SET cover_image_id = NULL WHERE cover_image_id = ?').run(img.id);
  removeImageFiles(img.file);
  res.json(loadProject(req.params.id));
});

export default r;
