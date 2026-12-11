// Prepara deploy/glamdecour.zip para enviar para o alojamento (Passenger / "Setup Node.js App").
//   npm run pack               → código + painel e landing compilados (sem dados)
//   npm run pack -- --with-data → inclui também a base de dados e as fotos atuais (primeira publicação)
// Nunca inclui server/.env nem node_modules.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'deploy');
const stage = path.join(out, 'glamdecour');
const withData = process.argv.includes('--with-data');

execSync('npm run build', { cwd: root, stdio: 'inherit' });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

const skip = new Set(['node_modules', 'data', '.env']);
fs.cpSync(path.join(root, 'server'), path.join(stage, 'server'), {
  recursive: true,
  filter: src => !skip.has(path.basename(src)) || path.dirname(src) !== path.join(root, 'server')
});
for (const app of ['admin', 'landing']) fs.cpSync(path.join(root, app, 'dist'), path.join(stage, app, 'dist'), { recursive: true });

if (withData) {
  const data = path.join(stage, 'server', 'data');
  fs.mkdirSync(data, { recursive: true });
  // VACUUM INTO dá uma cópia consistente mesmo com o servidor a correr (modo WAL).
  new DatabaseSync(path.join(root, 'server', 'data', 'glamdecour.db')).exec(`VACUUM INTO '${path.join(data, 'glamdecour.db').replaceAll("'", "''")}'`);
  fs.cpSync(path.join(root, 'server', 'data', 'uploads'), path.join(data, 'uploads'), { recursive: true });
}

execSync(`tar -a -c -f glamdecour.zip glamdecour`, { cwd: out, stdio: 'inherit' });
const mb = (fs.statSync(path.join(out, 'glamdecour.zip')).size / 1048576).toFixed(1);
console.log(`\ndeploy/glamdecour.zip (${mb} MB)${withData ? ' — com base de dados e fotos' : ''}`);
