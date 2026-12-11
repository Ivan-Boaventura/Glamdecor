import { Router } from 'express';
import { db } from '../db.js';
import { totals } from './quotes.js';

const r = Router();

r.get('/', (req, res) => {
  const count = (sql) => db.prepare(sql).get().n;
  const accepted = db.prepare(`SELECT id, discount, discount_type, vat_rate FROM quotes
    WHERE status = 'aceite' AND strftime('%Y', updated_at) = strftime('%Y', 'now')`).all();
  const itemsOf = db.prepare('SELECT qty, price FROM quote_items WHERE quote_id = ?');
  const acceptedTotal = accepted.reduce((a, q) => a + totals(itemsOf.all(q.id), q.discount, q.vat_rate, q.discount_type).total, 0);

  res.json({
    projects_published: count("SELECT COUNT(*) n FROM projects WHERE status = 'publicado'"),
    projects_draft: count("SELECT COUNT(*) n FROM projects WHERE status = 'rascunho'"),
    images: count('SELECT COUNT(*) n FROM images WHERE project_id IS NOT NULL'),
    images_missing_text: count(`SELECT COUNT(*) n FROM images WHERE project_id IS NOT NULL
      AND (alt IS NULL OR trim(alt) = '' OR caption IS NULL OR trim(caption) = '')`),
    quotes_open: count("SELECT COUNT(*) n FROM quotes WHERE status = 'enviada'"),
    quotes_draft: count("SELECT COUNT(*) n FROM quotes WHERE status = 'rascunho'"),
    quotes_accepted_year: accepted.length,
    accepted_total_year: acceptedTotal,
    clients: count('SELECT COUNT(*) n FROM clients')
  });
});

export default r;
