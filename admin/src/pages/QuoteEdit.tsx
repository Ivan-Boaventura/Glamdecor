import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Copy, Download, FileText, Package, Plus, Send, Trash2 } from 'lucide-react';
import { api, Client, Product, QuoteFull, QuoteLine } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, Card, Field, Modal, Notice, PageHeader, QuoteTable, QuoteTotals, Skeleton, quoteTotals } from '../components/ui';
import { ClientForm } from './Clients';
import PdfViewer from '../components/PdfViewer';
import ProductPicker from '../components/ProductPicker';
import { date, money } from '../format';

const blankLine = (): QuoteLine => ({ description: '', note: '', qty: 1, unit: '', price: 0 });

export default function QuoteEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const { data: q, setData, error } = useLoad<QuoteFull>(`/quotes/${id}`);
  const clients = useLoad<Client[]>('/clients');
  const [f, setF] = useState<QuoteFull | null>(null);
  const [newClient, setNewClient] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'send' | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  // O preço é copiado para a linha: mudar o catálogo depois não altera cotações existentes.
  const addProduct = (p: Product) => setF(x => {
    if (!x) return x;
    const line: QuoteLine = { description: p.name, note: p.description || '', qty: 1, unit: p.unit || '', price: p.price };
    const items = x.items.filter(l => l.description.trim() || l.price);
    return { ...x, items: [...items, line] };
  });

  useEffect(() => { if (q) setF({ ...q, items: q.items.length ? q.items : [blankLine()] }); }, [q]);
  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!q || !f) return <Skeleton lines={6} />;

  const editable = q.status === 'rascunho';
  const set = <K extends keyof QuoteFull>(k: K, v: QuoteFull[K]) => setF(x => x && ({ ...x, [k]: v }));
  const setLine = (i: number, v: Partial<QuoteLine>) => set('items', f.items.map((l, j) => j === i ? { ...l, ...v } : l));
  const totals = quoteTotals(f.items, Number(f.discount) || 0, Number(f.vat_rate) || 0);

  const save = async (silent = false) => {
    try {
      const updated = await api.put<QuoteFull>(`/quotes/${q.id}`, {
        title: f.title, client_id: f.client_id, discount: Number(f.discount) || 0, vat_rate: Number(f.vat_rate),
        valid_until: f.valid_until, notes: f.notes, items: f.items
      });
      setData(updated);
      if (!silent) toast('Cotação guardada.');
      return true;
    } catch (e) { toast((e as Error).message, 'danger'); return false; }
  };

  const setStatus = async (status: QuoteFull['status']) => {
    if (editable && !(await save(true))) return;
    try {
      setData(await api.post<QuoteFull>(`/quotes/${q.id}/status`, { status }));
      toast(`Estado: ${status}.`);
    } catch (e) { toast((e as Error).message, 'danger'); }
    setConfirm(null);
  };

  const duplicate = async () => {
    const copy = await api.post<QuoteFull>(`/quotes/${q.id}/duplicate`);
    toast(`Nova versão ${copy.ref} criada.`);
    nav(`/cotacoes/${copy.id}`);
  };

  const pdfUrl = `/api/quotes/${q.id}/pdf`;
  // O rascunho é guardado antes, para o PDF mostrar o que está no ecrã.
  const openPreview = async () => {
    if (editable && !(await save(true))) return;
    setPreview(`${pdfUrl}?v=${Date.now()}`);
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = `${pdfUrl}?download=1`;
    a.click();
  };

  const remove = async () => {
    await api.del(`/quotes/${q.id}`);
    toast('Rascunho apagado.');
    nav('/cotacoes');
  };

  return (
    <>
      <div className="no-print">
        <PageHeader
          breadcrumbs={[{ label: 'Cotações', onClick: () => nav('/cotacoes') }, { label: q.ref }]}
          title={<>Cotação <span className="mono" style={{ whiteSpace: 'nowrap', fontSize: '0.8em' }}>{q.ref}</span></>}
          subtitle={<span className="row" style={{ gap: 8 }}><Badge status={q.status} />
            {q.sent_at ? `Enviada a ${date(q.sent_at)}` : `Criada a ${date(q.created_at)}`}</span>}
          actions={editable ? <>
            <Button variant="ghost" icon={<Trash2 />} onClick={() => setConfirm('delete')}>Apagar</Button>
            <Button variant="ghost" icon={<FileText />} onClick={openPreview}>Pré-visualizar PDF</Button>
            <Button variant="secondary" onClick={() => save()}>Guardar</Button>
            <Button icon={<Send />} onClick={() => setConfirm('send')}>Marcar como enviada</Button>
          </> : <>
            <Button variant="ghost" icon={<FileText />} onClick={openPreview}>Pré-visualizar PDF</Button>
            <Button variant="ghost" icon={<Download />} onClick={download}>Descarregar PDF</Button>
            <Button variant="secondary" icon={<Copy />} onClick={duplicate}>Nova versão</Button>
            {q.status === 'enviada' && <>
              <Button variant="secondary" onClick={() => setStatus('rejeitada')}>Rejeitada</Button>
              <Button onClick={() => setStatus('aceite')}>Aceite</Button>
            </>}
          </>} />
      </div>

      {editable ? (
        <>
          <Card title="Cliente e condições">
            <div className="stack">
              <Field label="Projeto" value={f.title} onChange={e => set('title', e.target.value)} placeholder="Remodelação da sala, Sommerschield" />
              <div className="grid grid--2" style={{ alignItems: 'end' }}>
                <Field as="select" label="Cliente" value={f.client_id ?? ''} onChange={e => set('client_id', e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Escolher cliente…</option>
                  {clients.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Field>
                <div><Button variant="secondary" icon={<Plus />} onClick={() => setNewClient(true)}>Novo cliente</Button></div>
              </div>
              <div className="grid grid--3">
                <Field label="Válida até" type="date" value={f.valid_until || ''} onChange={e => set('valid_until', e.target.value)} />
                <Field label="Desconto (MT)" money type="number" min={0} step="0.01" value={f.discount} onChange={e => set('discount', e.target.value as unknown as number)} />
                <Field label="IVA (%)" type="number" min={0} max={100} step="0.01" value={Math.round(f.vat_rate * 10000) / 100}
                  onChange={e => set('vat_rate', Number(e.target.value) / 100)} hint="Guardado com a cotação." />
              </div>
            </div>
          </Card>

          <Card title="Linhas" subtitle="Uma linha por artigo, com o que está incluído na nota."
            actions={<>
              <Button variant="secondary" size="sm" icon={<Package />} onClick={() => setPicking(true)}>Do catálogo</Button>
              <Button variant="ghost" size="sm" icon={<Plus />} onClick={() => set('items', [...f.items, blankLine()])}>Linha livre</Button>
            </>}>
            <div className="gd-table-scroll">
              <table className="qlines">
                <thead><tr><th>Descrição</th><th>Qtd</th><th>Unid.</th><th>Preço unit.</th><th style={{ textAlign: 'right' }}>Total</th><th /></tr></thead>
                <tbody>
                  {f.items.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <div className="stack" style={{ gap: 4 }}>
                          <Field aria-label="Descrição" value={l.description} onChange={e => setLine(i, { description: e.target.value })} placeholder="Sofá de 3 lugares em linho cru" />
                          <Field aria-label="Nota" value={l.note || ''} onChange={e => setLine(i, { note: e.target.value })} placeholder="Inclui entrega e montagem" />
                        </div>
                      </td>
                      <td className="qlines__num"><Field aria-label="Quantidade" money type="number" min={0} step="0.01" value={l.qty} onChange={e => setLine(i, { qty: Number(e.target.value) })} /></td>
                      <td className="qlines__unit"><Field aria-label="Unidade" value={l.unit || ''} onChange={e => setLine(i, { unit: e.target.value })} placeholder="m²" /></td>
                      <td className="qlines__price"><Field aria-label="Preço unitário" money type="number" min={0} step="0.01" value={l.price} onChange={e => setLine(i, { price: Number(e.target.value) })} /></td>
                      <td className="qlines__tot">{money((l.qty || 0) * (l.price || 0))}</td>
                      <td><Button variant="ghost" size="sm" aria-label="Remover linha" icon={<Trash2 />} onClick={() => set('items', f.items.filter((_, j) => j !== i))}>{''}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 16, borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
              <QuoteTotals discount={Number(f.discount) || 0} vatRate={f.vat_rate} {...totals} />
            </div>
          </Card>

          <Card title="Observações">
            <Field as="textarea" rows={4} aria-label="Observações" value={f.notes || ''} onChange={e => set('notes', e.target.value)}
              placeholder="Prazo de execução, condições de pagamento, o que não está incluído." />
          </Card>
        </>
      ) : <QuoteDocument q={q} />}

      {picking && <ProductPicker onPick={addProduct} onClose={() => setPicking(false)} />}

      {newClient &&<ClientForm onCancel={() => setNewClient(false)} onSaved={c => {
        setNewClient(false); clients.reload(); set('client_id', c.id);
      }} />}

      <Modal open={!!preview} wide title={`Cotação ${q.ref}`} onClose={() => setPreview(null)}
        subtitle={editable ? 'Rascunho: o PDF leva a marca RASCUNHO até ser marcada como enviada.' : undefined}
        footer={<>
          <Button variant="ghost" onClick={() => setPreview(null)}>Fechar</Button>
          <Button icon={<Download />} onClick={download}>Descarregar PDF</Button>
        </>}>
        {preview && <PdfViewer url={preview} />}
      </Modal>

      <Modal open={confirm === 'send'} title="Marcar como enviada?" onClose={() => setConfirm(null)}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancelar</Button><Button onClick={() => setStatus('enviada')}>Marcar como enviada</Button></>}>
        Depois de enviada, a cotação deixa de poder ser editada. Uma alteração passa a ser uma nova versão com nova referência.
      </Modal>
      <Modal open={confirm === 'delete'} title="Apagar este rascunho?" onClose={() => setConfirm(null)}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancelar</Button><Button variant="danger" onClick={remove}>Apagar</Button></>}>
        A cotação {q.ref} e as suas linhas são apagadas de vez.
      </Modal>
    </>
  );
}

function QuoteDocument({ q }: { q: QuoteFull }) {
  return (
    <article className="qdoc">
      <header className="qdoc__head">
        <div className="qdoc__logo"><img src={`${import.meta.env.BASE_URL}logo.jpg`} alt="Glam Decor" /></div>
        <div style={{ textAlign: 'right' }}>
          <p className="overline">Cotação</p>
          <p className="mono" style={{ fontSize: 20 }}>{q.ref}</p>
          <p className="subtle">Emitida {date(q.sent_at || q.created_at)} · Válida até {date(q.valid_until)}</p>
        </div>
      </header>
      <div className="grid grid--2">
        <div>
          <p className="overline">Cliente</p>
          <p style={{ fontWeight: 600 }}>{q.client_name || '—'}</p>
          {q.client_address && <p className="muted">{q.client_address}</p>}
          {(q.client_phone || q.client_email) && <p className="muted">{[q.client_phone, q.client_email].filter(Boolean).join(' · ')}</p>}
          {q.client_nuit && <p className="muted">NUIT <span className="mono">{q.client_nuit}</span></p>}
        </div>
        <div>
          <p className="overline">Projeto</p>
          <p style={{ fontWeight: 600 }}>{q.title}</p>
        </div>
      </div>
      <QuoteTable items={q.items} discount={q.discount} vatRate={q.vat_rate} />
      {q.notes && <div><p className="overline">Observações</p><p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{q.notes}</p></div>}
    </article>
  );
}
