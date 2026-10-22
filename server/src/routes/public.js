import { Router } from 'express';
import { db, getContent } from '../db.js';
import { imageUrls } from '../images.js';

// Leitura pública para a landing page — só o que está publicado.
const r = Router();

r.get('/content', (req, res) => {
  const hero = getContent('hero');
  if (hero?.image_id) {
    const img = db.prepare('SELECT file FROM images WHERE id = ?').get(hero.image_id);
    hero.image = img ? imageUrls(img.file) : null;
  }
  res.json({
    hero,
    about: getContent('about'),
    services: getContent('services'),
    testimonials: getContent('testimonials'),
    contacts: getContent('contacts')
  });
});

r.get('/projects', (req, res) => {
  const projects = db.prepare(`SELECT id, title, category, place, year, area, description, featured, cover_image_id
    FROM projects WHERE status = 'publicado' ORDER BY position, created_at DESC`).all();
  const imgs = db.prepare('SELECT id, file, caption, alt, width, height FROM images WHERE project_id = ? ORDER BY position, id');
  res.json(projects.map(p => {
    const images = imgs.all(p.id).map(i => ({ ...i, urls: imageUrls(i.file), file: undefined }));
    return { ...p, featured: !!p.featured, images, cover: images.find(i => i.id === p.cover_image_id) || images[0] || null };
  }));
});

export default r;
