// Erro com mensagem que pode chegar ao utilizador.
export function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  e.expose = true;
  return e;
}

// Envolve handlers async para que os erros cheguem ao middleware de erro.
export const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export function updateRow(db, table, id, data) {
  const keys = Object.keys(data);
  if (!keys.length) return;
  const set = keys.map(k => `${k} = ?`).join(', ');
  const hasUpdated = ['projects', 'quotes', 'products'].includes(table);
  db.prepare(`UPDATE ${table} SET ${set}${hasUpdated ? ", updated_at = datetime('now')" : ''} WHERE id = ?`)
    .run(...keys.map(k => data[k]), id);
}
