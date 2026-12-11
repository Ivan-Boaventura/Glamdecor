import PDFDocument from 'pdfkit';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const font = (pkg, file) => path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'files', file);
const FONTS = {
  text: font('@fontsource/karla', 'karla-latin-400-normal.woff'),
  textBold: font('@fontsource/karla', 'karla-latin-600-normal.woff'),
  over: font('@fontsource/karla', 'karla-latin-700-normal.woff'),
  display: font('@fontsource/fraunces', 'fraunces-latin-300-normal.woff'),
  mono: font('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff'),
  monoBold: font('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff')
};
// WOFF → TTF: o fontkit do pdfkit falha com alguns WOFF; descomprimir as tabelas dá o TTF original.
function woffToSfnt(file) {
  const w = fs.readFileSync(file);
  const n = w.readUInt16BE(12);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    const [off, comp, orig] = [w.readUInt32BE(o + 4), w.readUInt32BE(o + 8), w.readUInt32BE(o + 12)];
    const raw = w.subarray(off, off + comp);
    tables.push({ tag: w.subarray(o, o + 4), checksum: w.readUInt32BE(o + 16), data: comp < orig ? zlib.inflateSync(raw) : raw });
  }
  fixMaxp(tables);
  const headerLen = 12 + n * 16;
  let size = headerLen;
  for (const t of tables) size += (t.data.length + 3) & ~3;
  const out = Buffer.alloc(size);
  out.writeUInt32BE(w.readUInt32BE(4), 0);
  out.writeUInt16BE(n, 4);
  const pow = 2 ** Math.floor(Math.log2(n));
  out.writeUInt16BE(pow * 16, 6); out.writeUInt16BE(Math.log2(pow), 8); out.writeUInt16BE(n * 16 - pow * 16, 10);
  let pos = headerLen;
  tables.forEach((t, i) => {
    const o = 12 + i * 16;
    t.tag.copy(out, o); out.writeUInt32BE(t.checksum, o + 4); out.writeUInt32BE(pos, o + 8); out.writeUInt32BE(t.data.length, o + 12);
    t.data.copy(out, pos); pos += (t.data.length + 3) & ~3;
  });
  return out;
}
// As fontes da Fontsource declaram na tabela maxp menos pontos do que alguns glifos têm
// (Karla: maxPoints 89, mas o "g" tem 91–92). O Adobe Acrobat respeita o limite e não desenha
// esses glifos ("Total a pa ar"). Recalcula-se o limite a partir dos glifos reais.
function fixMaxp(tables) {
  const get = tag => tables.find(t => t.tag.toString() === tag);
  const maxp = get('maxp'), head = get('head'), loca = get('loca'), glyf = get('glyf');
  if (!maxp || !head || !loca || !glyf || maxp.data.readUInt32BE(0) !== 0x00010000) return;
  const long = head.data.readInt16BE(50) === 1;
  const numGlyphs = maxp.data.readUInt16BE(4);
  const at = g => (long ? loca.data.readUInt32BE(g * 4) : loca.data.readUInt16BE(g * 2) * 2);
  let points = 0, contours = 0;
  for (let g = 0; g < numGlyphs; g++) {
    const a = at(g);
    if (a === at(g + 1)) continue;
    const nc = glyf.data.readInt16BE(a);
    if (nc <= 0) continue; // compostos: os limites de compostos ficam com folga abaixo
    points = Math.max(points, glyf.data.readUInt16BE(a + 10 + (nc - 1) * 2) + 1);
    contours = Math.max(contours, nc);
  }
  const data = Buffer.from(maxp.data); // cópia: o original pode ser uma vista do ficheiro
  const bump = (off, v) => data.writeUInt16BE(Math.max(data.readUInt16BE(off), v), off);
  bump(6, points); bump(8, contours);
  bump(10, points * 4); bump(12, contours * 4); // maxCompositePoints / maxCompositeContours
  maxp.data = data;
  maxp.checksum = 0; // deixa de corresponder; os leitores não o verificam por tabela
}
const FONT_DATA = Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, woffToSfnt(f)]));

const MARK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../admin/public/mark.png');

// Cores do tema claro do design system.
const C = {
  ink: '#1f1a15', muted: '#6a5e50', subtle: '#75695a', line: '#e6ddd0', lineStrong: '#cfc3b2',
  raised: '#f3ece2', obsidian: '#111010', onObsidian: '#f2e7d4', gold: '#b38f51', brass: '#8a6a26',
  terracotta: '#853f22'
};

const money = n => {
  const [i, d] = Math.abs(Number(n) || 0).toFixed(2).split('.');
  return `${n < 0 ? '-' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${d} MT`;
};
const date = s => {
  if (!s) return '—';
  const d = new Date(s.length <= 10 ? `${s}T00:00:00` : s.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const STATUS = { rascunho: 'RASCUNHO', enviada: 'ENVIADA', aceite: 'ACEITE', rejeitada: 'REJEITADA', expirada: 'EXPIRADA' };

/** Gera o PDF da cotação e devolve-o como Buffer. */
export function renderQuotePdf(q, { contacts = {}, settings = {} }) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: `Cotação ${q.ref}`, Author: 'Glam Decor' } });
  for (const [k, data] of Object.entries(FONT_DATA)) doc.registerFont(k, data);
  const chunks = [];
  doc.on('data', c => chunks.push(c));
  const done = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });

  const W = doc.page.width, H = doc.page.height, M = 48, CW = W - 2 * M;
  const over = (t, x, y, opts = {}) => doc.font('over').fontSize(7.5).fillColor(opts.color || C.brass)
    .text(t.toUpperCase(), x, y, { characterSpacing: 1.4, ...opts });

  // ---------- Cabeçalho obsidian ----------
  doc.rect(0, 0, W, 112).fill(C.obsidian);
  doc.rect(0, 112, W, 1.2).fill(C.gold);
  doc.image(MARK, M, 26, { height: 60 });
  doc.font('display').fontSize(22).fillColor(C.gold).text('GLAM DECOR', M + 60, 36, { characterSpacing: 2 });
  doc.font('text').fontSize(8.5).fillColor(C.onObsidian).text('O Rústico Redefinido Pelo Glamour', M + 61, 66);

  over('Cotação', M, 34, { width: CW, align: 'right', color: C.gold });
  doc.font('mono').fontSize(17).fillColor(C.onObsidian).text(q.ref, M, 48, { width: CW, align: 'right' });
  doc.font('text').fontSize(8.5).fillColor(C.onObsidian)
    .text(`Emitida ${date(q.sent_at || q.created_at)}  ·  Válida até ${date(q.valid_until)}`, M, 72, { width: CW, align: 'right' });

  // ---------- Cliente e projeto ----------
  let y = 140;
  const col = CW / 2;
  over('Cliente', M, y);
  over('Projeto', M + col, y);
  y += 14;
  doc.font('textBold').fontSize(11).fillColor(C.ink).text(q.client_name || '—', M, y, { width: col - 16 });
  doc.font('textBold').fontSize(11).fillColor(C.ink).text(q.title, M + col, y, { width: col });
  const clientLines = [q.client_address, [q.client_phone, q.client_email].filter(Boolean).join('  ·  '),
    q.client_nuit ? `NUIT ${q.client_nuit}` : null].filter(Boolean);
  doc.font('text').fontSize(9).fillColor(C.muted);
  let cy = y + 17;
  for (const l of clientLines) { doc.text(l, M, cy, { width: col - 16 }); cy = doc.y + 1; }
  y = Math.max(cy, doc.y) + 24;

  // ---------- Tabela ----------
  const cols = [
    // Largura útil (w − 20) cabe "9 999 999,99 MT" no preço e "999 999 999,99 MT" no total, em mono 9,5pt.
    { label: 'Produto', w: CW - 60 - 110 - 120, align: 'left' },
    { label: 'Qtd', w: 60, align: 'right' },
    { label: 'Preço unit.', w: 110, align: 'right' },
    { label: 'Total', w: 120, align: 'right' }
  ];
  const P = 10;
  const header = () => {
    doc.rect(M, y, CW, 26).fill(C.raised);
    doc.rect(M, y + 26, CW, 0.8).fill(C.lineStrong);
    let x = M;
    doc.font('textBold').fontSize(9).fillColor(C.ink);
    for (const c of cols) { doc.text(c.label, x + P, y + 8.5, { width: c.w - 2 * P, align: c.align }); x += c.w; }
    y += 27;
  };
  header();

  for (const it of q.items) {
    const dw = cols[0].w - 2 * P;
    doc.font('textBold').fontSize(10);
    const hDesc = doc.heightOfString(it.description, { width: dw });
    doc.font('text').fontSize(8.5);
    const hNote = it.note ? doc.heightOfString(it.note, { width: dw }) + 2 : 0;
    const rowH = Math.max(hDesc + hNote, 14) + 2 * P;
    if (y + rowH > H - 200) { doc.addPage(); y = M; header(); }

    doc.font('textBold').fontSize(10).fillColor(C.ink).text(it.description, M + P, y + P, { width: dw });
    if (it.note) doc.font('text').fontSize(8.5).fillColor(C.muted).text(it.note, M + P, y + P + hDesc + 2, { width: dw });
    const qty = String(it.qty).replace('.', ',') + (it.unit ? ` ${it.unit}` : '');
    let x = M + cols[0].w;
    doc.font('mono').fontSize(9.5).fillColor(C.ink);
    for (const [i, v] of [qty, money(it.price), money(it.qty * it.price)].entries()) {
      doc.text(v, x + P, y + P + 0.5, { width: cols[i + 1].w - 2 * P, align: 'right' });
      x += cols[i + 1].w;
    }
    y += rowH;
    doc.rect(M, y, CW, 0.6).fill(C.line);
  }

  // ---------- Totais ----------
  const discount = Number(q.discount_amount) || 0;
  const rows = [['Subtotal', money(q.subtotal)]];
  if (discount) rows.push([q.discount_type === 'percent' ? `Desconto ${String(q.discount).replace('.', ',')}%` : 'Desconto', '-' + money(discount)]);
  rows.push(q.vat_rate > 0 ? [`IVA ${Math.round(q.vat_rate * 100)}%`, money(q.vat)] : ['IVA', 'Isento']);
  const boxH = rows.length * 18 + 52;
  if (y + boxH > H - 150) { doc.addPage(); y = M; }
  doc.rect(M, y, CW, boxH).fill(C.raised);
  doc.rect(M, y, CW, 0.8).fill(C.lineStrong);
  const kx = M + CW - 260, vw = 140, vx = M + CW - P - vw;
  let ty = y + 16;
  for (const [k, v] of rows) {
    doc.font('text').fontSize(9).fillColor(C.muted).text(k, kx, ty + 1);
    doc.font('monoBold').fontSize(10).fillColor(C.ink).text(v, vx, ty, { width: vw, align: 'right' });
    ty += 18;
  }
  doc.rect(kx, ty + 2, M + CW - P - kx, 0.8).fill(C.lineStrong);
  doc.font('textBold').fontSize(10.5).fillColor(C.ink).text('Total a pagar', kx, ty + 14);
  doc.font('monoBold').fontSize(15).fillColor(C.terracotta).text(money(q.total), vx - 40, ty + 10, { width: vw + 40, align: 'right' });
  y += boxH + 20;

  // ---------- Dados para pagamento ----------
  // Cada linha "Nome: valor" das Definições vira uma célula; linhas sem ":" ficam só com o valor.
  const pay = String(settings.bank_details || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':');
    return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l];
  });
  if (pay.length) {
    const perRow = Math.min(4, pay.length);
    const inner = CW - 2 * 14;
    // Colunas à medida do texto (o NIB é longo), com o espaço que sobra repartido por igual.
    const need = pay.slice(0, perRow).map(([k, v]) => Math.max(
      doc.font('monoBold').fontSize(9.5).widthOfString(v), doc.font('text').fontSize(8).widthOfString(k)) + 16);
    const extra = (inner - need.reduce((a, b) => a + b, 0)) / perRow;
    const widths = extra >= 0 ? need.map(w => w + extra) : need.map(() => inner / perRow);
    const colX = widths.map((_, i) => widths.slice(0, i).reduce((a, b) => a + b, 0));
    const payH = 34 + Math.ceil(pay.length / perRow) * 34;
    if (y + payH > H - 110) { doc.addPage(); y = M; }
    doc.rect(M, y, CW, payH).lineWidth(0.8).strokeColor(C.line).stroke();
    doc.rect(M, y, 2.5, payH).fill(C.gold);
    over('Dados para pagamento', M + 14, y + 12);
    pay.forEach(([k, v], i) => {
      const cw = widths[i % perRow];
      const cx = M + 14 + colX[i % perRow], cyy = y + 30 + Math.floor(i / perRow) * 34;
      if (k) doc.font('text').fontSize(8).fillColor(C.muted).text(k, cx, cyy, { width: cw - 8, lineBreak: false, ellipsis: true });
      doc.font('monoBold').fontSize(9.5).fillColor(C.ink).text(v, cx, cyy + 11, { width: cw - 8, lineBreak: false, ellipsis: true });
    });
    y += payH + 20;
  }

  // ---------- Observações ----------
  if (q.notes) {
    doc.font('text').fontSize(9);
    const h = doc.heightOfString(q.notes, { width: CW });
    if (y + h + 20 > H - 110) { doc.addPage(); y = M; }
    over('Observações', M, y);
    doc.font('text').fontSize(9).fillColor(C.muted).text(q.notes, M, y + 14, { width: CW });
    y = doc.y + 20;
  }

  // ---------- Rodapé da empresa (todas as páginas) ----------
  const contactLine = [contacts.phone, contacts.email, contacts.address].filter(Boolean).join('  ·  ');
  const fiscal = [settings.company_nuit ? `NUIT ${settings.company_nuit}` : null, contacts.instagram].filter(Boolean).join('  ·  ');
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Marca de água por cima do conteúdo para o que ainda não é final.
    if (q.status !== 'enviada' && q.status !== 'aceite') {
      doc.save().rotate(-30, { origin: [W / 2, H / 2] })
        .font('over').fontSize(80).fillColor(C.muted).fillOpacity(0.12)
        .text(STATUS[q.status], 0, H / 2 - 40, { width: W, align: 'center', characterSpacing: 8, lineBreak: false }).restore();
      doc.fillOpacity(1);
    }
    const fy = H - 70;
    doc.rect(M, fy, CW, 0.8).fill(C.gold);
    doc.font('textBold').fontSize(8.5).fillColor(C.ink).text('Glam Decor', M, fy + 10, { lineBreak: false });
    if (settings.technician?.trim()) {
      const x = M + doc.widthOfString('Glam Decor');
      doc.font('text').fontSize(8.5).fillColor(C.muted).text(`  ·  Técnico: `, x, fy + 10, { lineBreak: false, continued: true })
        .font('textBold').fillColor(C.ink).text(settings.technician.trim(), { lineBreak: false });
    }
    if (contactLine) doc.font('text').fontSize(8).fillColor(C.muted).text(contactLine, M, fy + 22, { width: CW * 0.7 });
    if (fiscal) doc.font('text').fontSize(8).fillColor(C.muted).text(fiscal, M + CW / 2, fy + 10, { width: CW / 2, align: 'right' });
    doc.font('mono').fontSize(7.5).fillColor(C.subtle)
      .text(`${q.ref}  ·  ${i - range.start + 1}/${range.count}`, M, H - 30, { width: CW, align: 'right', lineBreak: false });
  }
  doc.end();
  return done;
}
