import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Inbox, Plus } from 'lucide-react';
import { api, Quote, QuoteFull } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, DataTable, EmptyState, PageHeader, Skeleton, Tabs } from '../components/ui';
import { date, money } from '../format';

export default function Quotes() {
  const nav = useNavigate();
  const { toast } = useSession();
  const [params, setParams] = useSearchParams();
  const { data } = useLoad<Quote[]>('/quotes');
  const [tab, setTab] = useState('todas');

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
        <DataTable<Quote> rows={rows} caption="Cotações" onRowClick={q => nav(`/cotacoes/${q.id}`)}
          footer={<span>{rows.length} cotação(ões)</span>}
          columns={[
            { key: 'ref', label: 'Ref.', mono: true },
            { key: 'title', label: 'Projeto' },
            { key: 'client_name', label: 'Cliente', secondary: true, render: q => q.client_name || '—' },
            { key: 'status', label: 'Estado', render: q => <Badge status={q.status} /> },
            { key: 'valid_until', label: 'Válida até', secondary: true, render: q => date(q.valid_until) },
            { key: 'total', label: 'Total', numeric: true, render: q => money(q.total) }
          ]} />
      )}
    </>
  );
}
