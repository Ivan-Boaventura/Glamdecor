import { Router } from 'express';
import { db } from '../db.js';
import { fail, pick, updateRow } from '../http.js';

const r = Router();
const FIELDS = ['name', 'email', 'phone', 'address', 'nuit', 'notes'];

r.get('/', (req, res) => {
  res.json(db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM quotes q WHERE q.client_id = c.id) AS quote_count
    FROM clients c ORDER BY c.name COLLATE NOCASE`).all());
});

r.get('/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  if (!c) throw fail(404, 'Cliente não encontrado.');
  res.json(c);
});

r.post('/', (req, res) => {
  const data = pick(req.body || {}, FIELDS);
  if (!data.name?.trim()) throw fail(400, 'O cliente precisa de um nome.');
  const { lastInsertRowid } = db.prepare('INSERT INTO clients (name) VALUES (?)').run(data.name.trim());
  updateRow(db, 'clients', lastInsertRowid, data);
  res.status(201).json(db.prepare('SELECT * FROM clients WHERE id = ?').get(lastInsertRowid));
});

r.put('/:id', (req, res) => {
  const data = pick(req.body || {}, FIELDS);
  if ('name' in data && !data.name?.trim()) throw fail(400, 'O cliente precisa de um nome.');
  updateRow(db, 'clients', req.params.id, data);
  res.json(db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id));
});

r.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

export default r;
