import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Copy, Download, FileText, MessageCircle, Package, Plus, Trash2 } from 'lucide-react';
import { api, Client, Content, Product, QuoteFull, QuoteLine } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, Card, DiscountType, Field, Modal, Notice, PageHeader, QuoteTable, QuoteTotals, Skeleton, quoteTotals } from '../components/ui';
import { ClientForm } from './Clients';
import PdfViewer from '../components/PdfViewer';
import ProductPicker from '../components/ProductPicker';
import { date, money } from '../format';
import { sendQuoteToWhatsApp } from '../whatsapp';

const blankLine = (): QuoteLine => ({ description: '', note: '', qty: 1, unit: '', price: 0 });

export default function QuoteEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const { data: q, setData, error } = useLoad<QuoteFull>(`/quotes/${id}`);
  const clients = useLoad<Client[]>('/clients');
  const content = useLoad<Content>('/content');
  const [f, setF] = useState<QuoteFull | null>(null);
  const [discountText, setDiscountText] = useState('');
  const [newClient, setNewClient] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  // O preço é copiado para a cotação: mudar o catálogo depois não altera cotações existentes.
  const addProduct = (p: Product) => setF(x => {
    if (!x) return x;
    const line: QuoteLine = { description: p.name, note: '', qty: 1, unit: p.unit || '', price: p.price };
    const items = x.items.filter(l => l.description.trim() || l.price);
    return { ...x, items: [...items, line] };
  });

  useEffect(() => {
    if (!q) return;
    setF({ ...q, items: q.items.length ? q.items : [blankLine()] });
    setDiscountText(q.discount ? String(q.discount).replace('.', ',') : '');
  }, [q]);
  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!q || !f) return <Skeleton lines={6} />;

  const editable = q.status === 'rascunho';
  const set = <K extends keyof QuoteFull>(k: K, v: QuoteFull[K]) => setF(x => x && ({ ...x, [k]: v }));
  const setLine = (i: number, v: Partial<QuoteLine>) => set('items', f.items.map((l, j) => j === i ? { ...l, ...v } : l));

  const discountType: DiscountType = f.discount_type || 'valor';
  const discount = Number(discountText.replace(',', '.')) || 0;
  const totals = quoteTotals(f.items, discount, f.vat_rate, discountType);
  const discountError = discount < 0 ? 'Não pode ser negativo.'
    : discountType === 'percent' && discount > 100 ? 'Máximo 100%.' : undefined;

  // Taxa das Definições; se a cotação já tem uma taxa própria, mantém-se.
  const standardRate = q.vat_rate > 0 ? q.vat_rate : content.data?.settings.vat_rate ?? 0.16;
  const canSend = !!f.client_id && f.items.some(l => l.description.trim());

  const save = async (silent = false) => {
    if (discountError) { toast(`Desconto: ${discountError}`, 'danger'); return null; }
    try {
      const updated = await api.put<QuoteFull>(`/quotes/${q.id}`, {
        title: f.title, client_id: f.client_id, discount, discount_type: discountType, vat_rate: Number(f.vat_rate),
        valid_until: f.valid_until, notes: f.notes, items: f.items
      });
      setData(updated);
      if (!silent) setSaved(true);
      return updated;
    } catch (e) { toast((e as Error).message, 'danger'); return null; }
  };

  const setStatus = async (status: QuoteFull['status']) => {
    try {
      setData(await api.post<QuoteFull>(`/quotes/${q.id}/status`, { status }));
      toast(`Cotação marcada como ${status}.`);
    } catch (e) { toast((e as Error).message, 'danger'); }
  };

  // Enviar = guardar, passar a "Enviada" (o PDF sai sem a marca RASCUNHO) e abrir o WhatsApp.
  const sendWhatsApp = async () => {
    setSending(true);
    try {
      await sendQuoteToWhatsApp(q, async () => {
        if (!editable) return q;
        if (!(await save(true))) return null;
        const sent = await api.post<QuoteFull>(`/quotes/${q.id}/status`, { status: 'enviada' });
        setData(sent);
        return sent;
      }, toast);
      setSaved(false);
    } catch (e) {
      toast((e as Error).message, 'danger');
    } finally { setSending(false); }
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

  const whatsappBtn = (label = 'Enviar para o WhatsApp') => (
    <Button className="gd-btn--whatsapp" icon={<MessageCircle />} onClick={sendWhatsApp} disabled={sending || (editable && !canSend)}>
      {sending ? 'A preparar…' : label}
    </Button>
  );

  return (
    <>
      <div className="no-print">
        <PageHeader
          breadcrumbs={[{ label: 'Cotações', onClick: () => nav('/cotacoes') }, { label: q.ref }]}
          title={<>Cotação <span className="mono" style={{ whiteSpace: 'nowrap', fontSize: '0.8em' }}>{q.ref}</span></>}
          subtitle={<span className="row" style={{ gap: 8 }}><Badge status={q.status} />
            {q.sent_at ? `Enviada a ${date(q.sent_at)}` : `Criada a ${date(q.created_at)}`}</span>}
          actions={editable ? <>
            <Button variant="ghost" icon={<Trash2 />} onClick={() => setConfirmDelete(true)}>Apagar</Button>
            <Button variant="secondary" icon={<FileText />} onClick={openPreview}>Pré-visualizar PDF</Button>
            <Button onClick={() => save()}>Guardar</Button>
          </> : <>
            <Button variant="ghost" icon={<FileText />} onClick={openPreview}>Pré-visualizar</Button>
            <Button variant="ghost" icon={<Download />} onClick={download}>Descarregar PDF</Button>
            <Button variant="secondary" icon={<Copy />} onClick={duplicate}>Nova versão</Button>
            {q.status === 'enviada' && <>
              <Button variant="secondary" onClick={() => setStatus('rejeitada')}>Rejeitada</Button>
              <Button variant="secondary" onClick={() => setStatus('aceite')}>Aceite</Button>
            </>}
            {(q.status === 'enviada' || q.status === 'aceite') && whatsappBtn('WhatsApp')}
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

                <div className="gd-field">
                  <label className="gd-field__label" htmlFor="discount">Desconto</label>
                  <div className={`affix${discountError ? ' affix--invalid' : ''}`}>
                    <input id="discount" className="affix__input" inputMode="decimal" placeholder="0"
                      value={discountText} aria-invalid={!!discountError}
                      onChange={e => setDiscountText(e.target.value.replace(/[^\d.,]/g, ''))} />
                    <div className="affix__seg" role="group" aria-label="Tipo de desconto">
                      {(['valor', 'percent'] as const).map(t => (
                        <button key={t} type="button" aria-pressed={discountType === t} onClick={() => set('discount_type', t)}>
                          {t === 'valor' ? 'MT' : '%'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {discountError ? <p className="gd-field__error">{discountError}</p>
                    : <p className="gd-field__hint">{totals.discountAmount > 0
                      ? `Menos ${money(totals.discountAmount)} no subtotal.` : 'Sobre o subtotal, antes do IVA.'}</p>}
                </div>

                <Field as="select" label="IVA" value={f.vat_rate > 0 ? 'com' : 'isento'}
                  onChange={e => set('vat_rate', e.target.value === 'com' ? standardRate : 0)}
                  options={[
                    { value: 'com', label: `Com IVA (${Math.round(standardRate * 100)}%)` },
                    { value: 'isento', label: 'Isento de IVA' }
                  ]} />
              </div>
            </div>
          </Card>

          <Card title="Produtos" subtitle="Escolha do catálogo ou escreva um produto à mão."
            actions={<>
              <Button variant="secondary" size="sm" icon={<Package />} onClick={() => setPicking(true)}>Do catálogo</Button>
              <Button variant="ghost" size="sm" icon={<Plus />} onClick={() => set('items', [...f.items, blankLine()])}>Produto à mão</Button>
            </>}>
            <div className="gd-table-scroll">
              <table className="qlines">
                <thead><tr><th>Produto</th><th>Qtd</th><th>Unid.</th><th>Preço unit.</th><th style={{ textAlign: 'right' }}>Total</th><th /></tr></thead>
                <tbody>
                  {f.items.map((l, i) => (
                    <tr key={i}>
                      <td><Field aria-label="Produto" value={l.description} onChange={e => setLine(i, { description: e.target.value })} placeholder="Sofá de 3 lugares em linho cru" /></td>
                      <td className="qlines__num"><NumField label="Quantidade" value={l.qty} onChange={qty => setLine(i, { qty })} /></td>
                      <td className="qlines__unit"><Field aria-label="Unidade" value={l.unit || ''} onChange={e => setLine(i, { unit: e.target.value })} placeholder="m²" /></td>
                      <td className="qlines__price"><NumField label="Preço unitário" value={l.price} onChange={price => setLine(i, { price })} /></td>
                      <td className="qlines__tot">{money((l.qty || 0) * (l.price || 0))}</td>
                      <td><Button variant="ghost" size="sm" aria-label="Remover produto" icon={<Trash2 />} onClick={() => set('items', f.items.filter((_, j) => j !== i))}>{''}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="qlines__totals">
              <QuoteTotals items={f.items} discount={discount} discountType={discountType} vatRate={f.vat_rate} />
            </div>
          </Card>

          <Card title="Observações">
            <Field as="textarea" rows={4} aria-label="Observações" value={f.notes || ''} onChange={e => set('notes', e.target.value)}
              placeholder="Prazo de execução, condições de pagamento, o que não está incluído." />
          </Card>
        </>
      ) : <QuoteDocument q={q} />}

      {picking && <ProductPicker onPick={addProduct} onClose={() => setPicking(false)} />}

      {newClient && <ClientForm onCancel={() => setNewClient(false)} onSaved={c => {
        setNewClient(false); clients.reload(); set('client_id', c.id);
      }} />}

      <Modal open={saved} title="Cotação guardada" onClose={() => setSaved(false)}
        footer={<>
          <Button variant="ghost" onClick={() => setSaved(false)}>Continuar a editar</Button>
          {whatsappBtn()}
        </>}>
        <div className="done">
          <span className="done__ico"><CheckCircle2 /></span>
          <div className="stack" style={{ gap: 6 }}>
            <p className="done__title">Guardada com sucesso.</p>
            <p className="muted">
              {q.ref} · {f.client_id ? clients.data?.find(c => c.id === f.client_id)?.name : 'sem cliente'} · <span className="mono">{money(totals.total)}</span>
            </p>
          </div>
        </div>
        {canSend ? (
          <p className="subtle" style={{ marginTop: 16 }}>
            Ao enviar, a cotação passa a <b>Enviada</b> e deixa de poder ser editada. No telemóvel, o PDF é partilhado direto no WhatsApp.
            No computador, o PDF é descarregado e o WhatsApp abre com a mensagem pronta; basta anexar o ficheiro.
          </p>
        ) : (
          <div style={{ marginTop: 16 }}>
            <Notice tone="warning">Para enviar, escolha o cliente e acrescente pelo menos um produto.</Notice>
          </div>
        )}
      </Modal>

      <Modal open={!!preview} wide title={`Cotação ${q.ref}`} onClose={() => setPreview(null)}
        subtitle={editable ? 'Rascunho: o PDF leva a marca RASCUNHO até ser enviado.' : undefined}
        footer={<>
          <Button variant="ghost" onClick={() => setPreview(null)}>Fechar</Button>
          <Button icon={<Download />} onClick={download}>Descarregar PDF</Button>
        </>}>
        {preview && <PdfViewer url={preview} />}
      </Modal>

      <Modal open={confirmDelete} title="Apagar este rascunho?" onClose={() => setConfirmDelete(false)}
        footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button><Button variant="danger" onClick={remove}>Apagar</Button></>}>
        A cotação {q.ref} e os seus produtos são apagados de vez.
      </Modal>
    </>
  );
}

// Número escrito livremente (sem setas): aceita vírgula ou ponto; o texto fica como foi escrito enquanto se edita.
const fmtNum = (n: number) => (n ? String(n).replace('.', ',') : '');
function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(() => fmtNum(value));
  // Valor mudado por fora (ex.: produto do catálogo): atualiza o texto.
  useEffect(() => {
    if ((Number(text.replace(',', '.')) || 0) !== (value || 0)) setText(fmtNum(value));
  }, [value]);
  return (
    <Field aria-label={label} money inputMode="decimal" placeholder="0" value={text}
      onChange={e => {
        const t = e.target.value.replace(/[^\d.,]/g, '');
        setText(t);
        onChange(Number(t.replace(',', '.')) || 0);
      }} />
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
          {q.client_phone && <p className="muted">{q.client_phone}</p>}
        </div>
        <div>
          <p className="overline">Projeto</p>
          <p style={{ fontWeight: 600 }}>{q.title}</p>
        </div>
      </div>
      <QuoteTable items={q.items} discount={q.discount} discountType={q.discount_type} vatRate={q.vat_rate} />
      {q.notes && <div><p className="overline">Observações</p><p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{q.notes}</p></div>}
    </article>
  );
}
