import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Download, Eye, FileText, Inbox, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, Quote, QuoteFull } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, DataTable, EmptyState, Modal, PageHeader, Skeleton, Tabs } from '../components/ui';
import PdfViewer from '../components/PdfViewer';
import { date, money } from '../format';
import { sendQuoteToWhatsApp } from '../whatsapp';

function Act({ label, icon, onClick, tone, disabled }: {
  label: string; icon: React.ReactNode; onClick: () => void; tone?: 'danger' | 'whatsapp'; disabled?: boolean;
}) {
  return (
    <button type="button" className={`rowact${tone ? ` rowact--${tone}` : ''}`} title={label} aria-label={label} disabled={disabled}
      onClick={e => { e.stopPropagation(); onClick(); }}>
      {icon}
    </button>
  );
}

export default function Quotes() {
  const nav = useNavigate();
  const { toast } = useSession();
  const [params, setParams] = useSearchParams();
  const { data, reload } = useLoad<Quote[]>('/quotes');
  const [tab, setTab] = useState('todas');
  const [preview, setPreview] = useState<{ q: Quote; url: string } | null>(null);
  const [toDelete, setToDelete] = useState<Quote | null>(null);
  const [sending, setSending] = useState<number | null>(null);

  const create = async () => {
    try { const q = await api.post<QuoteFull>('/quotes', {}); nav(`/cotacoes/${q.id}`); }
    catch (e) { toast((e as Error).message, 'danger'); }
  };
  // Guarda contra o efeito duplo do StrictMode, que criaria duas cotações.
  const creating = useRef(false);
  useEffect(() => {
    if (params.get('nova') && !creating.current) { creating.current = true; setParams({}); create(); }
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { todas: 0, rascunho: 0, enviada: 0, aceite: 0, rejeitada: 0, expirada: 0 };
    data?.forEach(q => { c.todas++; c[q.status]++; });
    return c;
  }, [data]);
  const rows = data?.filter(q => tab === 'todas' || q.status === tab) ?? [];

  const download = (q: Quote) => {
    const a = document.createElement('a');
    a.href = `/api/quotes/${q.id}/pdf?download=1`;
    a.click();
  };

  const duplicate = async (q: Quote) => {
    try {
      const copy = await api.post<QuoteFull>(`/quotes/${q.id}/duplicate`);
      toast(`Nova versão ${copy.ref} criada.`);
      nav(`/cotacoes/${copy.id}`);
    } catch (e) { toast((e as Error).message, 'danger'); }
  };

  const remove = async () => {
    if (!toDelete) return;
    try { await api.del(`/quotes/${toDelete.id}`); toast(`Rascunho ${toDelete.ref} apagado.`); reload(); }
    catch (e) { toast((e as Error).message, 'danger'); }
    setToDelete(null);
  };

  // Um rascunho passa a "Enviada" antes de sair, para o PDF não levar a marca RASCUNHO.
  const whatsapp = async (q: Quote) => {
    setSending(q.id);
    try {
      await sendQuoteToWhatsApp(q as QuoteFull, async () => {
        const full = q.status === 'rascunho'
          ? await api.post<QuoteFull>(`/quotes/${q.id}/status`, { status: 'enviada' })
          : await api.get<QuoteFull>(`/quotes/${q.id}`);
        return full;
      }, toast);
      reload();
    } catch (e) { toast((e as Error).message, 'danger'); }
    finally { setSending(null); }
  };

  const actions = (q: Quote) => {
    const draft = q.status === 'rascunho';
    return (
      <div className="rowacts">
        <Act label={draft ? 'Editar' : 'Abrir'} icon={draft ? <Pencil /> : <Eye />} onClick={() => nav(`/cotacoes/${q.id}`)} />
        <Act label="Pré-visualizar PDF" icon={<FileText />} onClick={() => setPreview({ q, url: `/api/quotes/${q.id}/pdf?v=${Date.now()}` })} />
        <Act label="Descarregar PDF" icon={<Download />} onClick={() => download(q)} />
        <Act label={draft ? 'Enviar para o WhatsApp (marca como enviada)' : 'Enviar para o WhatsApp'} icon={<MessageCircle />}
          tone="whatsapp" disabled={sending === q.id || (draft && (!q.client_id || !q.total))} onClick={() => whatsapp(q)} />
        <Act label="Nova versão" icon={<Copy />} onClick={() => duplicate(q)} />
        {draft ? <Act label="Apagar" icon={<Trash2 />} tone="danger" onClick={() => setToDelete(q)} />
          : <span className="rowact rowact--gap" aria-hidden="true" />}
      </div>
    );
  };

  return (
    <>
      <PageHeader title="Cotações" subtitle="Rascunhos editam-se livremente; depois de enviada, uma alteração cria nova versão."
        actions={<Button icon={<Plus />} onClick={create}>Nova cotação</Button>} />
      <Tabs active={tab} onChange={setTab} items={[
        { id: 'todas', label: 'Todas', count: counts.todas }, { id: 'rascunho', label: 'Rascunho', count: counts.rascunho },
        { id: 'enviada', label: 'Enviada', count: counts.enviada }, { id: 'aceite', label: 'Aceite', count: counts.aceite },
        { id: 'rejeitada', label: 'Rejeitada', count: counts.rejeitada }, { id: 'expirada', label: 'Expirada', count: counts.expirada }
      ]} />
      {!data ? <Skeleton /> : rows.length === 0 ? (
        <EmptyState icon={<Inbox strokeWidth={1.5} />} title="Nenhuma cotação aqui"
          action={<Button variant="secondary" onClick={create}>Criar cotação</Button>} />
      ) : (
        <>
        <ul className="qcards" aria-label="Cotações">
          {rows.map(q => (
            <li key={q.id} className="qcard">
              <button type="button" className="qcard__main" onClick={() => nav(`/cotacoes/${q.id}`)}>
                <span className="qcard__top">
                  <span className="mono qcard__ref">{q.ref}</span>
                  <Badge status={q.status} />
                </span>
                <span className="qcard__title">{q.title}</span>
                <span className="qcard__meta">{q.client_name || 'Sem cliente'} · válida até {date(q.valid_until)}</span>
                <span className="qcard__total">{money(q.total)}</span>
              </button>
              <div className="qcard__acts">{actions(q)}</div>
            </li>
          ))}
          <li className="qcards__foot">{rows.length} cotação(ões)</li>
        </ul>
        <div className="qtable">
        <DataTable<Quote> rows={rows} caption="Cotações" onRowClick={q => nav(`/cotacoes/${q.id}`)}
          footer={<span>{rows.length} cotação(ões)</span>}
          columns={[
            { key: 'ref', label: 'Ref.', mono: true },
            { key: 'title', label: 'Projeto' },
            { key: 'client_name', label: 'Cliente', secondary: true, render: q => q.client_name || '—' },
            { key: 'status', label: 'Estado', render: q => <Badge status={q.status} /> },
            { key: 'valid_until', label: 'Válida até', secondary: true, render: q => date(q.valid_until) },
            { key: 'total', label: 'Total', numeric: true, render: q => money(q.total) },
            { key: 'actions', label: 'Ações', align: 'right', render: q => actions(q) }
          ]} />
        </div>
        </>
      )}

      <Modal open={!!preview} wide title={preview ? `Cotação ${preview.q.ref}` : ''} onClose={() => setPreview(null)}
        subtitle={preview?.q.status === 'rascunho' ? 'Rascunho: o PDF leva a marca RASCUNHO até ser enviado.' : undefined}
        footer={<>
          <Button variant="ghost" onClick={() => setPreview(null)}>Fechar</Button>
          {preview && <Button icon={<Download />} onClick={() => download(preview.q)}>Descarregar PDF</Button>}
        </>}>
        {preview && <PdfViewer url={preview.url} />}
      </Modal>

      <Modal open={!!toDelete} title="Apagar este rascunho?" onClose={() => setToDelete(null)}
        footer={<><Button variant="ghost" onClick={() => setToDelete(null)}>Cancelar</Button><Button variant="danger" onClick={remove}>Apagar</Button></>}>
        A cotação {toDelete?.ref} e os seus produtos são apagados de vez.
      </Modal>
    </>
  );
}
