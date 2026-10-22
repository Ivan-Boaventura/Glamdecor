import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Star, Trash2 } from 'lucide-react';
import { api, Img, ProjectFull, upload } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, Card, DropFile, Field, MediaDropzone, Modal, Notice, PageHeader, Skeleton } from '../components/ui';
import { bytes } from '../format';

const CATEGORIES = ['Residencial', 'Comercial', 'Hotelaria', 'Escritório', 'Eventos', 'Mobiliário'];

function ImageCard({ img, isCover, first, last, onSave, onCover, onMove, onDelete }: {
  img: Img; isCover: boolean; first: boolean; last: boolean;
  onSave: (caption: string, alt: string) => Promise<void>; onCover: () => void;
  onMove: (dir: -1 | 1) => void; onDelete: () => void;
}) {
  const [caption, setCaption] = useState(img.caption || '');
  const [alt, setAlt] = useState(img.alt || '');
  const dirty = caption !== (img.caption || '') || alt !== (img.alt || '');
  const missing = !img.caption?.trim() || !img.alt?.trim();

  return (
    <article className="gimg">
      <div className="gimg__frame">
        <img src={img.urls.thumb} alt="" loading="lazy" />
        <span className="gimg__flags">
          {isCover && <Badge tone="brand">Capa</Badge>}
          {missing && <Badge tone="warning">Falta texto</Badge>}
        </span>
      </div>
      <div className="gimg__body">
        <span className="subtle mono">{img.width}×{img.height} · {bytes(img.bytes)}</span>
        <Field label="Legenda" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Sala, Sommerschield, 2025" />
        <Field label="Texto alternativo" value={alt} onChange={e => setAlt(e.target.value)} placeholder="Sala com sofá de linho cru e mesa de carvalho" />
        {dirty && <Button size="sm" variant="secondary" onClick={() => onSave(caption, alt)}>Guardar texto</Button>}
        <div className="gimg__actions">
          <Button size="sm" variant="ghost" aria-label="Mover para trás" disabled={first} onClick={() => onMove(-1)} icon={<ArrowLeft />}>{''}</Button>
          <Button size="sm" variant="ghost" aria-label="Mover para a frente" disabled={last} onClick={() => onMove(1)} icon={<ArrowRight />}>{''}</Button>
          {!isCover && <Button size="sm" variant="ghost" icon={<Star />} onClick={onCover}>Usar como capa</Button>}
          <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={onDelete}>Remover</Button>
        </div>
      </div>
    </article>
  );
}

export default function ProjectEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const { data: p, setData, error } = useLoad<ProjectFull>(`/projects/${id}`);
  const [form, setForm] = useState<Partial<ProjectFull>>({});
  const [queue, setQueue] = useState<DropFile[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<Img | 'project' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (p) setForm({ title: p.title, category: p.category, place: p.place, year: p.year, area: p.area, description: p.description, featured: p.featured }); }, [p?.id]);

  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!p) return <Skeleton lines={6} />;

  const set = (k: keyof ProjectFull) => (e: { target: { value: string } }) => setForm(f => ({ ...f, [k]: e.target.value }));

  const save = async (extra: Partial<ProjectFull> = {}) => {
    setSaving(true);
    try {
      const updated = await api.put<ProjectFull>(`/projects/${p.id}`, { ...form, year: form.year ? Number(form.year) : null, ...extra });
      setData(updated);
      toast(extra.status === 'publicado' ? 'Projeto publicado na landing.' : 'Alterações guardadas.');
    } catch (e) { toast((e as Error).message, 'danger'); }
    finally { setSaving(false); }
  };

  const onFiles = async (files: File[]) => {
    const accepted = files.slice(0, 20);
    const entries: DropFile[] = accepted.map(f => ({ name: f.name, size: bytes(f.size), thumb: URL.createObjectURL(f), progress: 0 }));
    setQueue(q => [...q.filter(x => !x.error && x.progress !== 100), ...entries]);
    // Um pedido por ficheiro: o progresso e as rejeições ficam por ficheiro.
    for (const f of accepted) {
      const fd = new FormData();
      fd.append('files', f);
      try {
        const res = await upload<{ results: Array<{ name: string; ok: boolean; error?: string }>; project: ProjectFull }>(
          `/projects/${p.id}/images`, fd,
          pct => setQueue(q => q.map(x => x.name === f.name ? { ...x, progress: Math.min(pct, 99) } : x)));
        const r = res.results[0];
        setQueue(q => q.map(x => x.name === f.name ? (r?.ok ? { ...x, progress: 100 } : { ...x, error: r?.error || 'Rejeitado.' }) : x));
        setData(res.project);
      } catch (e) {
        setQueue(q => q.map(x => x.name === f.name ? { ...x, error: (e as Error).message } : x));
      }
    }
  };

  const saveImage = async (img: Img, caption: string, alt: string) => {
    try {
      const updated = await api.put<Img>(`/projects/${p.id}/images/${img.id}`, { caption, alt });
      setData({ ...p, images: p.images.map(i => i.id === img.id ? updated : i) });
      toast('Texto da fotografia guardado.');
    } catch (e) { toast((e as Error).message, 'danger'); }
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const ids = p.images.map(i => i.id);
    [ids[idx], ids[idx + dir]] = [ids[idx + dir], ids[idx]];
    setData(await api.put<ProjectFull>(`/projects/${p.id}/images/order`, { ids }));
  };

  const doDelete = async () => {
    if (confirmDelete === 'project') {
      await api.del(`/projects/${p.id}`);
      toast('Projeto removido.');
      nav('/portfolio');
    } else if (confirmDelete) {
      setData(await api.del<ProjectFull>(`/projects/${p.id}/images/${confirmDelete.id}`));
      toast('Fotografia removida.');
    }
    setConfirmDelete(null);
  };

  const missingText = p.images.filter(i => !i.caption?.trim() || !i.alt?.trim()).length;

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Portfólio', onClick: () => nav('/portfolio') }, { label: p.title }]}
        title={p.title}
        subtitle={<span className="row" style={{ gap: 8 }}><Badge status={p.status} /> {p.images.length} fotografia(s)</span>}
        actions={<>
          {p.status === 'publicado'
            ? <Button variant="secondary" onClick={() => save({ status: 'rascunho' })}>Despublicar</Button>
            : <Button variant="secondary" disabled={saving} onClick={() => save({ status: 'publicado' })}>Publicar</Button>}
          {p.status !== 'arquivado' && <Button variant="ghost" onClick={() => save({ status: 'arquivado' })}>Arquivar</Button>}
          <Button disabled={saving} onClick={() => save()}>Guardar</Button>
        </>} />

      {missingText > 0 && p.status !== 'publicado' && (
        <Notice tone="warning">Antes de publicar, preencha a legenda e o texto alternativo de {missingText} fotografia(s).</Notice>
      )}

      <Card title="Detalhes do projeto">
        <div className="stack">
          <div className="grid grid--2">
            <Field label="Título" required value={form.title || ''} onChange={set('title')} />
            <Field as="select" label="Categoria" value={form.category || ''} onChange={set('category')}>
              <option value="">Sem categoria</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Field>
          </div>
          <div className="grid grid--3">
            <Field label="Local" value={form.place || ''} onChange={set('place')} placeholder="Sommerschield, Maputo" />
            <Field label="Ano" type="number" value={form.year ?? ''} onChange={set('year')} placeholder="2025" />
            <Field label="Área" value={form.area || ''} onChange={set('area')} placeholder="42 m²" />
          </div>
          <Field as="textarea" label="Descrição" value={form.description || ''} onChange={set('description')}
            hint="Divisões, materiais e medidas — carvalho, linho cru, 42 m² — em vez de adjetivos." />
          <label className="row">
            <input type="checkbox" checked={!!form.featured} onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))} />
            <span>Destacar na página inicial</span>
          </label>
        </div>
      </Card>

      <Card title="Fotografias" subtitle="A primeira (ou a marcada como capa) aparece no cartão do projeto. Os recortes 3:2 e 4:5 são gerados no servidor.">
        <div className="stack" style={{ gap: 24 }}>
          <MediaDropzone files={queue} onFiles={onFiles} onDismiss={name => setQueue(q => q.filter(x => x.name !== name))} />
          {p.images.length > 0 && (
            <div className="gallery">
              {p.images.map((img, i) => (
                <ImageCard key={img.id} img={img} isCover={p.cover?.id === img.id} first={i === 0} last={i === p.images.length - 1}
                  onSave={(c, a) => saveImage(img, c, a)}
                  onCover={() => save({ cover_image_id: img.id })}
                  onMove={dir => move(i, dir)}
                  onDelete={() => setConfirmDelete(img)} />
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="row">
        <Button variant="danger" icon={<Trash2 />} onClick={() => setConfirmDelete('project')}>Apagar projeto</Button>
      </div>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)}
        title={confirmDelete === 'project' ? 'Apagar este projeto?' : 'Remover fotografia?'}
        footer={<>
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
          <Button variant="danger" onClick={doDelete}>{confirmDelete === 'project' ? 'Apagar projeto' : 'Remover'}</Button>
        </>}>
        {confirmDelete === 'project'
          ? `O projeto e as ${p.images.length} fotografias são apagados de vez. Para o tirar só da landing, use Arquivar.`
          : 'A fotografia e os seus recortes são apagados do servidor.'}
      </Modal>
    </>
  );
}
