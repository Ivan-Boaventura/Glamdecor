import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image, Plus } from 'lucide-react';
import { api, ProjectFull, ProjectRow } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, EmptyState, Field, Modal, PageHeader, Skeleton, Tabs } from '../components/ui';

export default function Portfolio() {
  const nav = useNavigate();
  const { toast } = useSession();
  const { data } = useLoad<ProjectRow[]>('/projects');
  const [tab, setTab] = useState('todos');
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');

  const counts = useMemo(() => {
    const c: Record<string, number> = { todos: 0, publicado: 0, rascunho: 0, arquivado: 0 };
    data?.forEach(p => { c.todos++; c[p.status]++; });
    return c;
  }, [data]);
  const rows = data?.filter(p => tab === 'todos' || p.status === tab) ?? [];

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const p = await api.post<ProjectFull>('/projects', { title });
      nav(`/portfolio/${p.id}`);
    } catch (err) { toast((err as Error).message, 'danger'); }
  };

  return (
    <>
      <PageHeader title="Portfólio" subtitle="Os trabalhos que aparecem na landing page. Só os publicados ficam visíveis."
        actions={<Button icon={<Plus />} onClick={() => setCreating(true)}>Novo projeto</Button>} />

      <Tabs active={tab} onChange={setTab} items={[
        { id: 'todos', label: 'Todos', count: counts.todos },
        { id: 'publicado', label: 'Publicados', count: counts.publicado },
        { id: 'rascunho', label: 'Rascunhos', count: counts.rascunho },
        { id: 'arquivado', label: 'Arquivados', count: counts.arquivado }
      ]} />

      {!data ? <Skeleton lines={3} height={120} /> : rows.length === 0 ? (
        <EmptyState icon={<Image strokeWidth={1.5} />} title="Nenhum projeto aqui"
          action={<Button variant="secondary" onClick={() => setCreating(true)}>Criar projeto</Button>}>
          Cada projeto junta as fotografias de um trabalho, com local, ano e categoria.
        </EmptyState>
      ) : (
        <div className="grid grid--projects">
          {rows.map(p => (
            <button key={p.id} type="button" className="pcard" onClick={() => nav(`/portfolio/${p.id}`)}>
              <div className="pcard__frame">
                {p.cover ? <img src={p.cover.thumb} alt="" loading="lazy" /> : <span className="pcard__empty"><Image strokeWidth={1.5} /></span>}
                <Badge status={p.status} />
              </div>
              <div className="pcard__meta">
                <span className="pcard__title">{p.title}</span>
                <span className="subtle">
                  {[p.category, p.place, p.year].filter(Boolean).join(' · ') || 'Sem detalhes'} · {p.image_count} foto(s)
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={creating} title="Novo projeto" onClose={() => setCreating(false)}
        footer={<>
          <Button variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
          <Button type="submit" form="new-project" disabled={!title.trim()}>Criar e carregar fotografias</Button>
        </>}>
        <form id="new-project" onSubmit={create}>
          <Field label="Título" required autoFocus value={title} onChange={e => setTitle(e.target.value)}
            placeholder="Sala de estar, Sommerschield" hint="Nomeie a divisão e o bairro. Pode mudar depois." />
        </form>
      </Modal>
    </>
  );
}
