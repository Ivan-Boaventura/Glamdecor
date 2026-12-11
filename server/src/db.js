import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';

// Pasta do servidor (server/): os caminhos não dependem da pasta onde o processo arranca.
export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.resolve(SERVER_ROOT, process.env.DATA_DIR || 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'glamdecour.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT,
  place TEXT,
  year INTEGER,
  area TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','publicado','arquivado')),
  featured INTEGER NOT NULL DEFAULT 0,
  cover_image_id INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  original_name TEXT,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  caption TEXT,
  alt TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  nuit TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','enviada','aceite','rejeitada','expirada')),
  discount REAL NOT NULL DEFAULT 0,
  vat_rate REAL NOT NULL DEFAULT 0.16,
  valid_until TEXT,
  notes TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  ref TEXT UNIQUE,
  category TEXT,
  unit TEXT,
  price REAL NOT NULL DEFAULT 0,
  description TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  note TEXT,
  qty REAL NOT NULL DEFAULT 1,
  unit TEXT,
  price REAL NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0
);
`);

// Migrações simples: colunas acrescentadas depois da criação.
const hasColumn = (table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col);
if (!hasColumn('products', 'image_id')) db.exec('ALTER TABLE products ADD COLUMN image_id INTEGER');
// Desconto em valor (MT) ou em percentagem do subtotal.
if (!hasColumn('quotes', 'discount_type')) db.exec("ALTER TABLE quotes ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'valor'");

const BANK_DETAILS = [
  'BIM NIB: 00 0100000125342236157',
  'Número de conta: 1253422361',
  'E-Mola: 870771195',
  'WhatsApp: 875399536'
].join('\n');

const WHATSAPP = '+258 87 539 9536';

// Conteúdo inicial da landing — só entra se a chave ainda não existir.
const DEFAULT_CONTENT = {
  hero: {
    overline: 'Estúdio de interiores · Maputo',
    title: '',
    lede: '',
    cta: 'Pedir cotação',
    image_id: null
  },
  about: {
    title: 'O rústico redefinido pelo glamour',
    body: 'Acompanhamos cada projeto do primeiro esboço à última almofada.',
    image_id: null
  },
  services: [
    { title: 'Projeto de interiores', text: 'Planta, materiais e mobiliário para a casa inteira ou uma divisão.', tags: ['Residencial', 'Comercial'] },
    { title: 'Decoração e styling', text: 'Escolha de peças, têxteis e iluminação para um espaço já construído.', tags: ['Residencial'] },
    { title: 'Mobiliário por medida', text: 'Peças desenhadas para o espaço e produzidas por artesãos locais.', tags: ['Carpintaria'] }
  ],
  process: [
    { title: 'Conversa inicial', text: 'Ouvimos o que procura, visitamos o espaço e tiramos as medidas.' },
    { title: 'Proposta e cotação', text: 'Conceito, materiais e uma cotação detalhada, sem surpresas.' },
    { title: 'Produção e montagem', text: 'Coordenamos carpinteiros, fornecedores e a montagem em obra.' },
    { title: 'Entrega', text: 'Os últimos detalhes no lugar: o espaço pronto a viver.' }
  ],
  testimonials: [],
  contacts: { phone: '', whatsapp: WHATSAPP, email: '', address: '', instagram: '', facebook: '' },
  settings: { vat_rate: 0.16, quote_validity_days: 30, company_nuit: '', bank_details: BANK_DETAILS, technician: 'Paulo Ponzole' }
};
const insertContent = db.prepare('INSERT OR IGNORE INTO content (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(DEFAULT_CONTENT)) insertContent.run(k, JSON.stringify(v));

// Bases já criadas: o título e o texto de apoio do destaque passam a vir vazios
// (só se ainda tiverem o texto de exemplo) e os dados bancários entram se estiverem em branco.
{
  const read = k => JSON.parse(db.prepare('SELECT value FROM content WHERE key = ?').get(k).value);
  const write = (k, v) => db.prepare('UPDATE content SET value = ? WHERE key = ?').run(JSON.stringify(v), k);
  const hero = read('hero');
  if (hero.title === 'Interiores que respiram' || hero.lede?.startsWith('Desenhamos casas e espaços comerciais')) {
    if (hero.title === 'Interiores que respiram') hero.title = '';
    if (hero.lede?.startsWith('Desenhamos casas e espaços comerciais')) hero.lede = '';
    write('hero', hero);
  }
  const contacts = read('contacts');
  if (!contacts.whatsapp?.trim() || contacts.phone === '+258 84 000 0000') {
    if (!contacts.whatsapp?.trim()) contacts.whatsapp = WHATSAPP;
    if (contacts.phone === '+258 84 000 0000') contacts.phone = ''; // número de exemplo
    write('contacts', contacts);
  }
  const settings = read('settings');
  if (!settings.bank_details?.trim()) settings.bank_details = BANK_DETAILS;
  if (settings.technician === undefined) settings.technician = 'Paulo Ponzole';
  write('settings', settings);
}

// Primeiro utilizador a partir de .env.
const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (userCount === 0) {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
      .run(email.toLowerCase(), process.env.ADMIN_NAME || 'Administrador', bcrypt.hashSync(password, 10));
    console.log(`Utilizador inicial criado: ${email}`);
  } else {
    console.warn('Sem utilizadores. Define ADMIN_EMAIL e ADMIN_PASSWORD no ficheiro server/.env.');
  }
}

export function getContent(key) {
  const row = db.prepare('SELECT value FROM content WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : null;
}

export function setContent(key, value) {
  db.prepare(`INSERT INTO content (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(key, JSON.stringify(value));
}

export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
