import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { issue, requireAuth, COOKIE } from '../auth.js';
import { fail, wrap } from '../http.js';

const r = Router();

r.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase().trim());
  if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) {
    throw fail(401, 'Email ou palavra-passe incorretos.');
  }
  issue(res, user);
  res.json({ id: user.id, name: user.name, email: user.email });
}));

r.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

r.get('/me', requireAuth, (req, res) => res.json(req.user));

r.put('/me', requireAuth, wrap(async (req, res) => {
  const { name, current_password, new_password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(String(name).trim(), user.id);
  if (new_password) {
    if (String(new_password).length < 8) throw fail(400, 'A nova palavra-passe precisa de pelo menos 8 caracteres.');
    if (!(await bcrypt.compare(String(current_password || ''), user.password_hash))) {
      throw fail(400, 'A palavra-passe atual não está correta.');
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(String(new_password), 10), user.id);
  }
  const fresh = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(user.id);
  issue(res, fresh);
  res.json(fresh);
}));

export default r;
