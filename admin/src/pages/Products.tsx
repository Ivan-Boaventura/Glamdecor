import { FormEvent, useMemo, useRef, useState } from 'react';
import { ImagePlus, LayoutGrid, List, Package, Plus, Search, Trash2 } from 'lucide-react';
import { api, Product, upload } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, DataTable, EmptyState, Field, Modal, PageHeader, Skeleton, Tabs } from '../components/ui';
import { money } from '../format';

export const UNITS = ['un', 'm²', 'm', 'ml', 'kg', 'par', 'conjunto', 'hora', 'dia', 'serviço'];
const EMPTY: Partial<Product> = { name: '', ref: '', category: '', unit: 'un', price: 0, description: '', active: true };

// Inicial do nome em Fraunces quando o produto ainda não tem fotografia.
export function ProductThumb({ p, className = 'thumb' }: { p: Pick<Product, 'name' | 'image'>; className?: string }) {
  return p.image
    ? <img className={className} src={p.image['4x5']} alt="" loading="lazy" />
    : <span className={`${className} thumb--ph`} aria-hidden="true">{p.name.trim()[0]?.toUpperCase()}</span>;
}

function ProductForm({ initial, categories, onSaved, onCancel }: {
  initial: Partial<Product>; categories: string[]; onSaved: () => void; onCancel: () => void;
}) {
  const { toast } = useSession();
  const [f, setF] = useState<Partial<Product>>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial.image ? initial.image['4x5'] : null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const set = (k: keyof Product) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));

  const pick = (fl: File | undefined) => {
    if (!fl) return;
    setFile(fl); setRemovePhoto(false); setPreview(URL.createObjectURL(fl));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, price: Number(f.price) || 0 };
      const saved = f.id ? await api.put<Product>(`/products/${f.id}`, body) : await api.post<Product>('/products', body);
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        try { await upload(`/products/${saved.id}/image`, fd); }
        catch (err) { toast(`Produto guardado, mas a fotografia falhou: ${(err as Error).message}`, 'danger'); onSaved(); return; }
      } else if (removePhoto && saved.image) {
        await api.del(`/products/${saved.id}/image`);
      }
      toast('Produto guardado.');
      onSaved();
    } catch (err) { toast((err as Error).message, 'danger'); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    try { await api.del(`/products/${f.id}`); toast('Produto apagado.'); onSaved(); }
    catch (err) { toast((err as Error).message, 'danger'); }
  };

  if (confirmDelete) return (
    <Modal title="Apagar este produto?" onClose={() => setConfirmDelete(false)}
      footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button><Button variant="danger" onClick={remove}>Apagar</Button></>}>
      {f.name} sai do catálogo. As cotações já feitas mantêm as linhas como estão. Para só o esconder das novas cotações, desative-o.
    </Modal>
  );

  return (
    <Modal wide title={f.id ? 'Editar produto' : 'Novo produto'} subtitle={f.ref ? `Referência ${f.ref}` : undefined} onClose={onCancel}
      footer={<>
        {f.id && <Button variant="danger" style={{ marginRight: 'auto' }} onClick={() => setConfirmDelete(true)}>Apagar</Button>}
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" form="product-form" disabled={busy}>{busy ? 'A guardar…' : 'Guardar'}</Button>
      </>}>
      <form id="product-form" className="pform" onSubmit={submit}>
        <div className="pform__photo">
          <button type="button" className="pform__frame" onClick={() => input.current?.click()}
            onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
            aria-label={preview ? 'Trocar fotografia' : 'Escolher fotografia'}>
            {preview ? <img src={preview} alt="" /> : (
              <span className="pform__empty"><ImagePlus strokeWidth={1.5} />Arraste ou escolha uma fotografia</span>
            )}
          </button>
          <input ref={input} type="file" hidden accept="image/jpeg,image/webp,image/png" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="pform__hint">JPG, WebP ou PNG, a partir de 600px. Recortada em 4:5.</span>
          {preview && <Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => { setPreview(null); setFile(null); setRemovePhoto(true); }}>Remover fotografia</Button>}
        </div>
        <div className="stack">
          <Field label="Nome" required autoFocus value={f.name || ''} onChange={set('name')} placeholder="Sofá de 3 lugares em linho cru" />
          <div className="grid grid--2">
            <Field label="Referência" value={f.ref || ''} onChange={set('ref')} placeholder="SOF-003" hint="Opcional. Tem de ser única." />
            <Field label="Categoria" value={f.category || ''} onChange={set('category')} list="product-categories" placeholder="Mobiliário" />
            <datalist id="product-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="grid grid--2">
            <Field label="Preço (MT)" required money type="number" min={0} step="0.01" value={f.price ?? 0} onChange={set('price')} hint="Sem IVA." />
            <Field as="select" label="Unidade" value={f.unit || 'un'} onChange={set('unit')}
              options={UNITS.map(u => ({ value: u, label: u }))} />
          </div>
          <Field as="textarea" rows={3} label="Descrição" value={f.description || ''} onChange={set('description')}
            hint="Entra como nota na linha da cotação: materiais, medidas, o que está incluído." />
          <label className="row">
            <input type="checkbox" checked={!!f.active} onChange={e => setF(x => ({ ...x, active: e.target.checked }))} />
            <span>Ativo — disponível para novas cotações</span>
          </label>
        </div>
      </form>
    </Modal>
  );
}

export default function Products() {
  const { data, reload } = useLoad<Product[]>('/products');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [tab, setTab] = useState('todas');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>(() => {
    try { return (localStorage.getItem('gd-products-view') as 'grid' | 'list') || 'grid'; } catch { return 'grid'; }
  });
  const changeView = (v: 'grid' | 'list') => { setView(v); try { localStorage.setItem('gd-products-view', v); } catch { /* */ } };

  const categories = useMemo(() => [...new Set((data || []).map(p => p.category).filter(Boolean) as string[])].sort(), [data]);
  const rows = (data || []).filter(p =>
    (tab === 'todas' || (tab === 'inativos' ? !p.active : p.category === tab)) &&
    (!q || `${p.name} ${p.ref || ''} ${p.description || ''}`.toLowerCase().includes(q.toLowerCase())));
  const active = (data || []).filter(p => p.active).length;

  return (
    <>
      <PageHeader breadcrumbs={[{ label: 'Comercial' }]} title="Produtos"
        subtitle={data?.length
          ? `${active} produto(s) ativo(s) em ${categories.length} categoria(s). Os preços são sem IVA e entram nas cotações com um clique.`
          : 'Catálogo de produtos e serviços com preço, para usar nas cotações.'}
        actions={<Button icon={<Plus />} onClick={() => setEditing(EMPTY)}>Novo produto</Button>} />

      {!data ? <Skeleton lines={3} height={120} /> : data.length === 0 ? (
        <EmptyState icon={<Package strokeWidth={1.5} />} title="Ainda não há produtos"
          action={<Button variant="secondary" onClick={() => setEditing(EMPTY)}>Adicionar produto</Button>}>
          Registe mobiliário, materiais e serviços com o preço por unidade. Depois adicione-os às cotações com um clique.
        </EmptyState>
      ) : <>
        <Tabs active={tab} onChange={setTab} items={[
          { id: 'todas', label: 'Todos', count: data.length },
          ...categories.map(c => ({ id: c, label: c, count: data.filter(p => p.category === c).length })),
          ...(data.some(p => !p.active) ? [{ id: 'inativos', label: 'Inativos', count: data.filter(p => !p.active).length }] : [])
        ]} />

        <div className="toolbar">
          <div className="search">
            <Search size={16} className="search__ico" />
            <Field aria-label="Procurar produto" placeholder="Procurar por nome ou referência" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <div className="seg" role="group" aria-label="Vista">
            <button type="button" aria-pressed={view === 'grid'} onClick={() => changeView('grid')}><LayoutGrid /> Catálogo</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => changeView('list')}><List /> Lista</button>
          </div>
        </div>

        {rows.length === 0 ? <EmptyState title="Nenhum produto encontrado">Tente outro termo ou categoria.</EmptyState>
          : view === 'grid' ? (
            <div className="catalog">
              {rows.map(p => (
                <button key={p.id} type="button" className={`prod${p.active ? '' : ' prod--off'}`} onClick={() => setEditing(p)}>
                  <span className="prod__frame">
                    {p.image ? <img src={p.image['4x5']} alt="" loading="lazy" /> : (
                      <span className="prod__ph"><span className="prod__ph-mono">{p.name.trim()[0]?.toUpperCase()}</span><span className="prod__ph-text">Sem fotografia</span></span>
                    )}
                    {!p.active && <span className="prod__flag"><Badge>Inativo</Badge></span>}
                  </span>
                  <span className="prod__body">
                    {p.category && <span className="prod__over">{p.category}</span>}
                    <span className="prod__name">{p.name}</span>
                    <span className="prod__line">
                      <span className="prod__ref">{p.ref || '—'}</span>
                      <span className="prod__price">{money(p.price)} {p.unit && <span className="prod__unit">/ {p.unit}</span>}</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <DataTable<Product> rows={rows} caption="Produtos" onRowClick={p => setEditing(p)}
              footer={<span>{rows.length} produto(s)</span>}
              columns={[
                { key: 'name', label: 'Produto', render: p => (
                  <span className="cell-prod">
                    <ProductThumb p={p} />
                    <span>
                      <span style={{ fontWeight: 600, display: 'block' }}>{p.name}</span>
                      <span className="gd-table__ref">{p.ref || '—'}</span>
                    </span>
                  </span>
                ) },
                { key: 'category', label: 'Categoria', render: p => p.category ? <Badge className="gd-badge--category">{p.category}</Badge> : '—' },
                { key: 'active', label: 'Estado', render: p => p.active ? <Badge tone="success">Ativo</Badge> : <Badge>Inativo</Badge> },
                { key: 'unit', label: 'Unid.', secondary: true, render: p => p.unit || '—' },
                { key: 'price', label: 'Preço', numeric: true, render: p => money(p.price) }
              ]} />
          )}
      </>}

      {editing && <ProductForm initial={editing} categories={categories}
        onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}
