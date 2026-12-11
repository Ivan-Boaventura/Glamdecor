// Apaga os dados de teste: cotações, clientes, produtos e projetos do portfólio (com as fotos).
// Mantém utilizadores, definições (dados bancários, técnico, NUIT), textos da landing
// e as imagens do Destaque e do Sobre.
//
//   node scripts/limpar-dados-teste.mjs              → só mostra o que seria apagado
//   node scripts/limpar-dados-teste.mjs --confirmar  → faz uma cópia de segurança e apaga
//
// Depois de apagar, reinicie a aplicação no painel.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const serverRoot = path.resolve(import.meta.dirname, '..');
const dataDir = path.resolve(serverRoot, process.env.DATA_DIR || 'data');
const dbFile = path.join(dataDir, 'glamdecour.db');
if (!fs.existsSync(dbFile)) { console.error(`Base de dados não encontrada: ${dbFile}`); process.exit(1); }

const db = new DatabaseSync(dbFile);
db.exec('PRAGMA foreign_keys = ON;');
const count = sql => db.prepare(sql).get().n;
const content = key => { const r = db.prepare('SELECT value FROM content WHERE key = ?').get(key); return r ? JSON.parse(r.value) : {}; };

// Imagens a manter: as do Destaque e do Sobre.
const keep = [content('hero').image_id, content('about').image_id].filter(Boolean);
const keepList = keep.length ? keep.join(',') : '0';
const doomed = db.prepare(`SELECT id, file FROM images WHERE id NOT IN (${keepList})`).all();

console.log(`Base de dados: ${dbFile}\n`);
console.log('Vai apagar:');
console.log(`  cotações  ${count('SELECT COUNT(*) n FROM quotes')} (com ${count('SELECT COUNT(*) n FROM quote_items')} linhas)`);
console.log(`  clientes  ${count('SELECT COUNT(*) n FROM clients')}`);
console.log(`  produtos  ${count('SELECT COUNT(*) n FROM products')}`);
console.log(`  projetos  ${count('SELECT COUNT(*) n FROM projects')}`);
console.log(`  imagens   ${doomed.length}`);
console.log('\nMantém: utilizadores, definições, textos da landing' + (keep.length ? `, ${keep.length} imagem(ns) do Destaque/Sobre` : '') + '.');

if (!process.argv.includes('--confirmar')) {
  console.log('\nNada foi apagado. Para apagar, corra outra vez com --confirmar');
  process.exit(0);
}

// Cópia de segurança antes de tocar em nada.
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const backup = path.join(dataDir, `glamdecour-antes-de-limpar-${stamp}.db`);
db.exec(`VACUUM INTO '${backup.replaceAll("'", "''")}'`);
console.log(`\nCópia de segurança: ${backup}`);

db.exec('BEGIN');
try {
  db.exec(`
    DELETE FROM quote_items;
    DELETE FROM quotes;
    DELETE FROM clients;
    DELETE FROM products;
    DELETE FROM projects;
    DELETE FROM images WHERE id NOT IN (${keepList});
  `);
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  console.error('Erro — nada foi apagado:', e.message);
  process.exit(1);
}

// Ficheiros de imagem que já nenhum registo usa (os apagados agora e restos de uploads antigos).
const uploads = path.join(dataDir, 'uploads');
const inUse = new Set(db.prepare('SELECT file FROM images').all().map(r => r.file));
let removed = 0;
for (const variant of fs.existsSync(uploads) ? fs.readdirSync(uploads) : []) {
  const dir = path.join(uploads, variant);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!inUse.has(file)) { fs.rmSync(path.join(dir, file)); removed++; }
  }
}
db.exec('VACUUM');
console.log(`Feito. ${removed} ficheiros de imagem removidos. Reinicie a aplicação no painel.`);
