import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { db } from './db.js';

const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('JWT_SECRET não definido: as sessões caem a cada reinício.');

export const COOKIE = 'gd_session';
const MAX_AGE = 7 * 24 * 3600 * 1000;

export function issue(res, user) {
  const token = jwt.sign({ sub: user.id, name: user.name, email: user.email }, SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === 'production'
  });
}

export function requireAuth(req, res, next) {
  try {
    const p = jwt.verify(req.cookies?.[COOKIE] || '', SECRET);
    // O utilizador tem de continuar a existir: remover o acesso corta a sessão já.
    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(p.sub);
    if (!user) throw new Error('removido');
    req.user = { id: user.id, name: user.name, email: user.email };
    next();
  } catch {
    res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
  }
}
