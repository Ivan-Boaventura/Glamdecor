import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Camera, FolderOpen, Image, Package, Plus, Send, Wallet } from 'lucide-react';
import { ProjectRow, Quote, Stats } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, Card, EmptyState, Notice, Skeleton, STATUS } from '../components/ui';
import { date, money } from '../format';

const PIPE: Array<{ status: Quote['status']; color: string }> = [
  { status: 'rascunho', color: 'var(--line-control)' },
  { status: 'enviada', color: 'var(--info)' },
  { status: 'aceite', color: 'var(--success)' },
  { status: 'rejeitada', color: 'var(--danger)' },
  { status: 'expirada', color: 'var(--warning)' }
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite';
}

export default function Dashboard() {
  const { user } = useSession();
  const nav = useNavigate();
  const stats = useLoad<Stats>('/stats');
  const quotes = useLoad<Quote[]>('/quotes');
  const projects = useLoad<ProjectRow[]>('/projects');
  const s = stats.data;

  const today = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  const byStatus = PIPE.map(p => {
    const list = (quotes.data || []).filter(q => q.status === p.status);
    return { ...p, count: list.length, total: list.reduce((a, q) => a + q.total, 0) };
  });
  const pipeTotal = byStatus.reduce((a, b) => a + b.total, 0);

  const summary = s && [
    s.quotes_open ? `${s.quotes_open} cotação(ões) à espera de resposta` : null,
    s.quotes_draft ? `${s.quotes_draft} rascunho(s) por enviar` : null,
    s.images_missing_text ? `${s.images_missing_text} fotografia(s) por legendar` : null
  ].filter(Boolean).join(' · ');

  return (
    <>
      <section className="welcome">
        <img src={`${import.meta.env.BASE_URL}mark.png`} alt="" className="welcome__mark" aria-hidden="true" />
        <div className="welcome__text">
          <p className="welcome__date">{today}</p>
          <h1 className="welcome__title">{greeting()}, <em>{user?.name?.split(' ')[0] ?? ''}</em></h1>
          <p className="welcome__sub">{summary || 'Está tudo em dia.'}</p>
        </div>
        <div className="welcome__actions">
          <Button icon={<Plus />} onClick={() => nav('/cotacoes?nova=1')}>Nova cotação</Button>
          <Button variant="secondary" className="gd-btn--onDark" icon={<Package />} onClick={() => nav('/produtos')}>Produtos</Button>
        </div>
      </section>

      {s && s.images_missing_text > 0 && (
        <Notice tone="warning">
          {s.images_missing_text} fotografia(s) sem legenda ou texto alternativo. Só podem ser publicadas depois de preenchidas.
        </Notice>
      )}

      {!s ? <Skeleton lines={2} height={90} /> : (
        <section className="kpis" aria-label="Resumo">
          <button type="button" className="kpi" onClick={() => nav('/cotacoes')}>
            <span className="kpi__top"><span className="kpi__ico kpi__ico--brand"><Wallet /></span><ArrowUpRight className="kpi__go" /></span>
            <span className="kpi__label">Aceite em {new Date().getFullYear()}</span>
            <span className="kpi__value kpi__value--money" title={money(s.accepted_total_year)}>{money(s.accepted_total_year)}</span>
            <span className="kpi__note"><b>{s.quotes_accepted_year}</b> cotação(ões) aceite(s)</span>
          </button>
          <button type="button" className="kpi" onClick={() => nav('/cotacoes')}>
            <span className="kpi__top"><span className="kpi__ico kpi__ico--info"><Send /></span><ArrowUpRight className="kpi__go" /></span>
            <span className="kpi__label">Em negociação</span>
            <span className="kpi__value">{s.quotes_open}</span>
            <span className="kpi__note">cotações enviadas · <b>{s.quotes_draft}</b> em rascunho</span>
          </button>
          <button type="button" className="kpi" onClick={() => nav('/portfolio')}>
            <span className="kpi__top"><span className="kpi__ico kpi__ico--gold"><FolderOpen /></span><ArrowUpRight className="kpi__go" /></span>
            <span className="kpi__label">Portfólio</span>
            <span className="kpi__value">{s.projects_published}</span>
            <span className="kpi__note">projetos publicados · <b>{s.projects_draft}</b> em rascunho</span>
          </button>
          <button type="button" className="kpi" onClick={() => nav('/portfolio')}>
            <span className="kpi__top"><span className="kpi__ico kpi__ico--olive"><Camera /></span><ArrowUpRight className="kpi__go" /></span>
            <span className="kpi__label">Fotografias</span>
            <span className="kpi__value">{s.images}</span>
            <span className="kpi__note">no portfólio</span>
          </button>
        </section>
      )}

      <div className="split">
        <Card title="Cotações" subtitle="Valor por estado, com IVA."
          actions={<Button variant="ghost" size="sm" onClick={() => nav('/cotacoes')}>Ver todas</Button>}>
          {!quotes.data ? <Skeleton /> : quotes.data.length === 0 ? (
            <EmptyState title="Ainda não há cotações">Crie a primeira a partir do botão Nova cotação.</EmptyState>
          ) : (
            <div className="stack" style={{ gap: 24 }}>
              <div>
                <div className="pipe" role="img" aria-label="Distribuição do valor das cotações por estado">
                  {byStatus.filter(b => b.total > 0).map(b => (
                    <span key={b.status} style={{ flex: b.total / pipeTotal, background: b.color }} />
                  ))}
                </div>
                <div className="pipe__legend">
                  {byStatus.filter(b => b.count > 0).map(b => (
                    <div className="pipe__key" key={b.status}>
                      <span className="pipe__name"><span className="pipe__dot" style={{ background: b.color }} />{STATUS[b.status].label} · {b.count}</span>
                      <span className="pipe__amount">{money(b.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <ul className="qlist">
                {quotes.data.slice(0, 5).map(q => (
                  <li key={q.id}>
                    <button type="button" className="qlist__row" onClick={() => nav(`/cotacoes/${q.id}`)}>
                      <span className="qlist__title">{q.title}</span>
                      <span className="qlist__total">{money(q.total)}</span>
                      <span className="qlist__meta"><span className="mono">{q.ref}</span>·<span>{q.client_name || 'Sem cliente'}</span>·<span>{date(q.created_at)}</span></span>
                      <span style={{ justifySelf: 'end' }}><Badge status={q.status} /></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card title="Portfólio" subtitle="Os trabalhos mais recentes."
          actions={<Button variant="ghost" size="sm" onClick={() => nav('/portfolio')}>Abrir</Button>}>
          {!projects.data ? <Skeleton /> : projects.data.length === 0 ? (
            <EmptyState icon={<Image strokeWidth={1.5} />} title="Sem projetos"
              action={<Button variant="secondary" onClick={() => nav('/portfolio')}>Criar projeto</Button>} />
          ) : (
            <div className="mosaic">
              {projects.data.slice(0, 4).map(p => (
                <div className="mosaic__cell" key={p.id}>
                  <button type="button" className="mosaic__item" onClick={() => nav(`/portfolio/${p.id}`)} aria-label={p.title}>
                    {p.cover ? <img src={p.cover['4x5']} alt="" loading="lazy" /> : <span className="mosaic__empty"><Image strokeWidth={1.5} /></span>}
                  </button>
                  <span className="mosaic__cap">
                    <span className="mosaic__title">{p.title}</span>
                    <span className="mosaic__place">{[p.place, p.year].filter(Boolean).join(' · ') || STATUS[p.status].label}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
