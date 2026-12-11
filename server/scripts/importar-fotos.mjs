// Importa as fotos organizadas (pasta "fotoglam") para o portfólio e para o Destaque/Sobre.
//
//   node scripts/importar-fotos.mjs ../../fotoglam
//
// Estrutura esperada da pasta:
//   0 - Destaque e Sobre/   destaque….jpeg  sobre….jpeg
//   1 - …/  2 - …/  …       uma pasta por projeto; as fotos entram por ordem de nome, a primeira é a capa
//
// Os projetos ficam publicados. Um projeto com o mesmo título já existente é ignorado,
// por isso pode correr o script outra vez sem duplicar nada. Depois, reinicie a aplicação.
import fs from 'node:fs';
import path from 'node:path';
import { db, getContent, setContent } from '../src/db.js';
import { processImage } from '../src/images.js';

const MIN_SIDE = 500; // fotos do WhatsApp: aceitar tamanhos menores do que no painel

// Título, categoria e texto de cada pasta (pelo número no início do nome).
const PROJECTS = {
  1: { title: 'Cozinha com ilha ripada', category: 'Cozinha', featured: true,
    description: 'Cozinha em lacado creme de alto brilho, ilha com revestimento ripado, bancada em pedra e teto falso com iluminação embutida.' },
  2: { title: 'Móvel de TV com painel iluminado', category: 'Sala',
    description: 'Parede de TV com painel em madeira, iluminação LED indireta, ripado escuro e nichos laterais.' },
  3: { title: 'Painéis de TV ripados', category: 'Sala',
    description: 'Painéis ripados em madeira com móveis suspensos, nichos iluminados e retroiluminação.' },
  4: { title: 'Cozinha em cinza e madeira', category: 'Cozinha',
    description: 'Módulos inferiores em cinza escuro, armários superiores em madeira e coluna de forno embutida.' },
  5: { title: 'Roupeiros e estantes por medida', category: 'Mobiliário por medida',
    description: 'Roupeiros, estantes e interiores desenhados à medida de cada espaço.' },
  6: { title: 'Divisória ripada e aparador', category: 'Mobiliário por medida',
    description: 'Divisória em ripado de madeira com consola suspensa e aparador em branco e madeira.' }
};

const root = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(root)) {
  console.error('Indique a pasta das fotos: node scripts/importar-fotos.mjs <pasta>');
  process.exit(1);
}

const isPhoto = f => /\.(jpe?g|png|webp)$/i.test(f);
const insertImage = db.prepare(
  'INSERT INTO images (project_id, file, original_name, width, height, bytes, alt, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);

async function addImage(file, projectId, alt, position) {
  const buf = fs.readFileSync(file);
  const out = await processImage(buf, { minSide: MIN_SIDE });
  const { lastInsertRowid } = insertImage.run(projectId, out.file, path.basename(file), out.width, out.height, buf.length, alt, position);
  return Number(lastInsertRowid);
}

const folders = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
let made = 0, photos = 0;

for (const folder of folders) {
  const n = Number(folder.match(/^(\d+)/)?.[1]);
  const dir = path.join(root, folder);
  const files = fs.readdirSync(dir).filter(isPhoto).sort();

  if (n === 0) {
    // Destaque (hero) e Sobre.
    for (const [key, prefix] of [['hero', 'destaque'], ['about', 'sobre']]) {
      const f = files.find(x => x.toLowerCase().startsWith(prefix));
      if (!f) continue;
      if (getContent(key)?.image_id) { console.log(`– ${key === 'hero' ? 'Destaque' : 'Sobre'}: já tem imagem, ignorado`); continue; }
      const id = await addImage(path.join(dir, f), null, 'Glam Decor', 0);
      setContent(key, { ...getContent(key), image_id: id });
      console.log(`✓ ${key === 'hero' ? 'Destaque' : 'Sobre'}: ${f}`);
      photos++;
    }
    continue;
  }

  const meta = PROJECTS[n];
  if (!meta) { console.log(`– ${folder}: sem definição, ignorada`); continue; }
  if (db.prepare('SELECT 1 FROM projects WHERE title = ?').get(meta.title)) {
    console.log(`– ${meta.title}: já existe, ignorado`);
    continue;
  }
  const { lastInsertRowid } = db.prepare(
    `INSERT INTO projects (title, category, description, status, featured, position) VALUES (?, ?, ?, 'publicado', ?, ?)`
  ).run(meta.title, meta.category, meta.description, meta.featured ? 1 : 0, n);
  const projectId = Number(lastInsertRowid);
  let cover = null;
  for (const [i, f] of files.entries()) {
    try {
      const id = await addImage(path.join(dir, f), projectId, meta.title, i);
      cover ??= id;
      photos++;
    } catch (e) {
      console.log(`  ! ${f}: ${e.message}`);
    }
  }
  db.prepare('UPDATE projects SET cover_image_id = ? WHERE id = ?').run(cover, projectId);
  console.log(`✓ ${meta.title}: ${files.length} fotos`);
  made++;
}

console.log(`\nFeito: ${made} projetos, ${photos} fotos. Reinicie a aplicação no painel.`);
