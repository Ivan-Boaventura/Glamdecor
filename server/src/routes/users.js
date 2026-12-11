import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { fail, wrap } from '../http.js';

// Todos os utilizadores têm o mesmo acesso ao painel.
const r = Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const list = () => db.prepare('SELECT id, name, email, created_at FROM users ORDER BY created_at, id').all();

function checkPassword(pw) {
  if (String(pw || '').length < 8) throw fail(400, 'A palavra-passe precisa de pelo menos 8 caracteres.');
}

r.get('/', (req, res) => res.json(list()));

r.post('/', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!name) throw fail(400, 'Indique o nome.');
  if (!EMAIL.test(email)) throw fail(400, 'Email inválido.');
  checkPassword(req.body?.password);
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw fail(409, 'Já existe um utilizador com esse email.');
  const { lastInsertRowid } = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
    .run(email, name, await bcrypt.hash(String(req.body.password), 10));
  res.status(201).json(db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(lastInsertRowid));
}));

// Redefinir a palavra-passe de outra pessoa (a própria muda-se em /auth/me, com a atual).
r.put('/:id/password', wrap(async (req, res) => {
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) throw fail(404, 'Utilizador não encontrado.');
  checkPassword(req.body?.password);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(String(req.body.password), 10), user.id);
  res.json({ ok: true });
}));

r.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw fail(400, 'Não pode remover o seu próprio acesso.');
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(id)) throw fail(404, 'Utilizador não encontrado.');
  if (db.prepare('SELECT COUNT(*) n FROM users').get().n <= 1) throw fail(400, 'Tem de ficar pelo menos um utilizador.');
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

export default r;
