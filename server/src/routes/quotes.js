import { Router } from 'express';
import { db, tx, getContent } from '../db.js';
import { fail, pick, updateRow, wrap } from '../http.js';
import { renderQuotePdf } from '../quotePdf.js';

const r = Router();
const FIELDS = ['client_id', 'title', 'discount', 'discount_type', 'vat_rate', 'valid_until', 'notes'];
const STATUSES = ['rascunho', 'enviada', 'aceite', 'rejeitada', 'expirada'];

// discount é um valor em MT ou, com discount_type = 'percent', uma percentagem do subtotal.
export function totals(items, discount, vatRate, discountType = 'valor') {
  const sub = items.reduce((a, it) => a + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const d = Math.max(0, Number(discount) || 0);
  const amount = Math.min(sub, discountType === 'percent' ? sub * Math.min(d, 100) / 100 : d);
  const vat = (sub - amount) * (Number(vatRate) || 0);
  return { subtotal: sub, discount_amount: amount, vat, total: sub - amount + vat };
}

function clean(body) {
  const data = pick(body || {}, FIELDS);
  if ('discount_type' in data && !['valor', 'percent'].includes(data.discount_type)) throw fail(400, 'Tipo de desconto inválido.');
  if ('discount' in data) {
    const d = Number(data.discount) || 0;
    if (d < 0) throw fail(400, 'O desconto não pode ser negativo.');
    if (data.discount_type === 'percent' && d > 100) throw fail(400, 'O desconto não pode passar de 100%.');
    data.discount = d;
  }
  return data;
}

// Cotações enviadas passam a "Expirada" quando a validade termina.
function expireOld() {
  db.prepare(`UPDATE quotes SET status = 'expirada', updated_at = datetime('now')
    WHERE status = 'enviada' AND valid_until IS NOT NULL AND valid_until < date('now')`).run();
}

function nextRef() {
  const year = new Date().getFullYear();
  const last = db.prepare("SELECT ref FROM quotes WHERE ref LIKE ? ORDER BY id DESC LIMIT 1").get(`GD-${year}-%`);
  const n = last ? Number(last.ref.split('-')[2]) + 1 : 1;
  return `GD-${year}-${String(n).padStart(4, '0')}`;
}

function loadQuote(id) {
  const q = db.prepare(`SELECT q.*, c.name AS client_name, c.email AS client_email, c.phone AS client_phone,
      c.address AS client_address, c.nuit AS client_nuit
    FROM quotes q LEFT JOIN clients c ON c.id = q.client_id WHERE q.id = ?`).get(id);
  if (!q) throw fail(404, 'Cotação não encontrada.');
  const items = db.prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY position, id').all(id);
  return { ...q, items, ...totals(items, q.discount, q.vat_rate, q.discount_type) };
}

function saveItems(quoteId, items) {
  db.prepare('DELETE FROM quote_items WHERE quote_id = ?').run(quoteId);
  const ins = db.prepare('INSERT INTO quote_items (quote_id, description, note, qty, unit, price, position) VALUES (?, ?, ?, ?, ?, ?, ?)');
  items.filter(it => String(it.description || '').trim()).forEach((it, i) =>
    ins.run(quoteId, String(it.description).trim(), it.note || null, Number(it.qty) || 0, it.unit || null, Number(it.price) || 0, i));
}

r.get('/', (req, res) => {
  expireOld();
  const rows = db.prepare(`SELECT q.*, c.name AS client_name FROM quotes q
    LEFT JOIN clients c ON c.id = q.client_id ORDER BY q.created_at DESC, q.id DESC`).all();
  const itemsOf = db.prepare('SELECT qty, price FROM quote_items WHERE quote_id = ?');
  res.json(rows.map(q => ({ ...q, ...totals(itemsOf.all(q.id), q.discount, q.vat_rate, q.discount_type) })));
});

r.get('/:id', (req, res) => { expireOld(); res.json(loadQuote(req.params.id)); });

// PDF: inline para pré-visualizar, ?download=1 para descarregar.
r.get('/:id/pdf', wrap(async (req, res) => {
  const q = loadQuote(req.params.id);
  const pdf = await renderQuotePdf(q, { contacts: getContent('contacts') || {}, settings: getContent('settings') || {} });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="Cotacao-${q.ref}.pdf"`);
  res.send(pdf);
}));

r.post('/', (req, res) => {
  const data = clean(req.body);
  const settings = getContent('settings') || {};
  const validity = Number(settings.quote_validity_days) || 30;
  const id = tx(() => {
    const { lastInsertRowid } = db.prepare(`INSERT INTO quotes (ref, title, vat_rate, valid_until)
      VALUES (?, ?, ?, date('now', ?))`).run(nextRef(), data.title?.trim() || 'Nova cotação',
      settings.vat_rate ?? 0.16, `+${validity} days`);
    updateRow(db, 'quotes', lastInsertRowid, data);
    if (Array.isArray(req.body?.items)) saveItems(lastInsertRowid, req.body.items);
    return lastInsertRowid;
  });
  res.status(201).json(loadQuote(id));
});

r.put('/:id', (req, res) => {
  const q = loadQuote(req.params.id);
  if (q.status !== 'rascunho') throw fail(409, 'Só rascunhos podem ser editados. Duplique a cotação para criar uma nova versão.');
  tx(() => {
    updateRow(db, 'quotes', q.id, clean(req.body));
    if (Array.isArray(req.body?.items)) saveItems(q.id, req.body.items);
  });
  res.json(loadQuote(q.id));
});

r.post('/:id/status', (req, res) => {
  const q = loadQuote(req.params.id);
  const status = req.body?.status;
  if (!STATUSES.includes(status)) throw fail(400, 'Estado inválido.');
  if (status === 'enviada') {
    if (!q.client_id) throw fail(400, 'Escolha o cliente antes de enviar.');
    if (!q.items.length) throw fail(400, 'A cotação não tem produtos.');
  }
  db.prepare(`UPDATE quotes SET status = ?, sent_at = CASE WHEN ? = 'enviada' THEN datetime('now') ELSE sent_at END,
    updated_at = datetime('now') WHERE id = ?`).run(status, status, q.id);
  res.json(loadQuote(q.id));
});

// Nova versão: copia produtos e condições para um novo rascunho com nova referência.
r.post('/:id/duplicate', (req, res) => {
  const q = loadQuote(req.params.id);
  const id = tx(() => {
    const validity = Number(getContent('settings')?.quote_validity_days) || 30;
    const { lastInsertRowid } = db.prepare(`INSERT INTO quotes (ref, client_id, title, discount, discount_type, vat_rate, valid_until, notes)
      VALUES (?, ?, ?, ?, ?, ?, date('now', ?), ?)`)
      .run(nextRef(), q.client_id, q.title, q.discount, q.discount_type, q.vat_rate, `+${validity} days`, q.notes);
    saveItems(lastInsertRowid, q.items);
    return lastInsertRowid;
  });
  res.status(201).json(loadQuote(id));
});

r.delete('/:id', (req, res) => {
  const q = loadQuote(req.params.id);
  if (q.status !== 'rascunho') throw fail(409, 'Só rascunhos podem ser apagados.');
  db.prepare('DELETE FROM quotes WHERE id = ?').run(q.id);
  res.json({ ok: true });
});

export default r;
