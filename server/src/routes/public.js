import { Router } from 'express';
import { db, getContent } from '../db.js';
import { imageUrls, withImage } from '../images.js';

// Leitura pública para a landing page — só o que está publicado.
const r = Router();

r.get('/content', (req, res) => {
  res.json({
    hero: withImage(getContent('hero')),
    about: withImage(getContent('about')),
    services: getContent('services'),
    process: getContent('process'),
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

// Catálogo: produtos ativos, sem preços (o preço vai na cotação). Os serviços já têm secção própria.
r.get('/products', (req, res) => {
  const rows = db.prepare(`SELECT p.id, p.name, p.category, p.description, i.file AS image_file
    FROM products p LEFT JOIN images i ON i.id = p.image_id
    WHERE p.active = 1 AND lower(coalesce(p.category, '')) NOT LIKE 'servi%' ORDER BY p.category, p.name`).all();
  res.json(rows.map(({ image_file, ...p }) => ({ ...p, image: image_file ? imageUrls(image_file) : null })));
});

export default r;
