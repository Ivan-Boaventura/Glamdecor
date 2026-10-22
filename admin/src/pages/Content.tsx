import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, Content, ImageUrls, upload } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Button, Card, Field, MediaDropzone, Notice, PageHeader, Skeleton, Tabs } from '../components/ui';

type Key = 'hero' | 'about' | 'services' | 'testimonials' | 'contacts';

export default function ContentPage() {
  const { toast } = useSession();
  const { data, error } = useLoad<Content>('/content');
  const [c, setC] = useState<Content | null>(null);
  const [tab, setTab] = useState<Key>('hero');
  const [heroUploading, setHeroUploading] = useState<string | null>(null);

  useEffect(() => { if (data) setC(structuredClone(data)); }, [data]);
  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!c) return <Skeleton lines={6} />;

  const save = async (key: Key) => {
    try { await api.put(`/content/${key}`, c[key]); toast('Secção guardada.'); }
    catch (e) { toast((e as Error).message, 'danger'); }
  };
  const patch = <K extends Key>(key: K, value: Partial<Content[K]>) =>
    setC(prev => prev && ({ ...prev, [key]: Array.isArray(value) ? value : { ...prev[key], ...value } }));

  const uploadHero = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setHeroUploading(f.name);
    const fd = new FormData();
    fd.append('file', f);
    try {
      const r = await upload<{ id: number; urls: ImageUrls }>('/content/images', fd);
      patch('hero', { image_id: r.id, image: r.urls });
      toast('Imagem carregada. Guarde a secção para a aplicar.');
    } catch (e) { toast((e as Error).message, 'danger'); }
    finally { setHeroUploading(null); }
  };

  const saveBtn = (key: Key) => <Button onClick={() => save(key)}>Guardar secção</Button>;

  return (
    <>
      <PageHeader title="Conteúdo da página" subtitle="Textos e imagens da landing page. Cada secção guarda-se em separado." />
      <Tabs active={tab} onChange={id => setTab(id as Key)} items={[
        { id: 'hero', label: 'Destaque' }, { id: 'about', label: 'Sobre' }, { id: 'services', label: 'Serviços', count: c.services.length },
        { id: 'testimonials', label: 'Testemunhos', count: c.testimonials.length }, { id: 'contacts', label: 'Contactos' }
      ]} />

      {tab === 'hero' && (
        <Card title="Destaque" subtitle="O primeiro bloco da página, sobre fundo preto." footer={saveBtn('hero')}>
          <div className="stack">
            <Field label="Sobrelinha" value={c.hero.overline} onChange={e => patch('hero', { overline: e.target.value })} />
            <Field label="Título" value={c.hero.title} onChange={e => patch('hero', { title: e.target.value })} hint="Uma ou duas linhas, nunca mais." />
            <Field as="textarea" rows={3} label="Texto de apoio" value={c.hero.lede} onChange={e => patch('hero', { lede: e.target.value })} />
            <Field label="Texto do botão" value={c.hero.cta} onChange={e => patch('hero', { cta: e.target.value })} />
            <div className="stack" style={{ gap: 8 }}>
              <span className="gd-field__label">Imagem de fundo</span>
              {c.hero.image && <img src={c.hero.image['3x2']} alt="" style={{ width: '100%', maxWidth: 520, aspectRatio: '3/2', objectFit: 'cover' }} />}
              <MediaDropzone multiple={false} title="Arraste a imagem do destaque"
                files={heroUploading ? [{ name: heroUploading, progress: 50 }] : []} onFiles={uploadHero} />
            </div>
          </div>
        </Card>
      )}

      {tab === 'about' && (
        <Card title="Sobre o estúdio" footer={saveBtn('about')}>
          <div className="stack">
            <Field label="Título" value={c.about.title} onChange={e => patch('about', { title: e.target.value })} />
            <Field as="textarea" rows={8} label="Texto" value={c.about.body} onChange={e => patch('about', { body: e.target.value })} />
          </div>
        </Card>
      )}

      {tab === 'services' && (
        <Card title="Serviços" subtitle="Numerados pela ordem em que aparecem."
          actions={<Button variant="secondary" size="sm" icon={<Plus />} onClick={() => patch('services', [...c.services, { title: '', text: '', tags: [] }])}>Adicionar</Button>}
          footer={saveBtn('services')}>
          <div className="stack" style={{ gap: 32 }}>
            {c.services.map((s, i) => {
              const upd = (v: Partial<typeof s>) => patch('services', c.services.map((x, j) => j === i ? { ...x, ...v } : x));
              return (
                <div key={i} className="stack">
                  <div className="row row--between">
                    <span className="overline">{String(i + 1).padStart(2, '0')}</span>
                    <Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => patch('services', c.services.filter((_, j) => j !== i))}>Remover</Button>
                  </div>
                  <Field label="Título" value={s.title} onChange={e => upd({ title: e.target.value })} />
                  <Field as="textarea" rows={3} label="Descrição" value={s.text} onChange={e => upd({ text: e.target.value })} />
                  <Field label="Etiquetas" value={s.tags.join(', ')} hint="Separadas por vírgula."
                    onChange={e => upd({ tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {tab === 'testimonials' && (
        <Card title="Testemunhos"
          actions={<Button variant="secondary" size="sm" icon={<Plus />} onClick={() => patch('testimonials', [...c.testimonials, { author: '', role: '', text: '' }])}>Adicionar</Button>}
          footer={saveBtn('testimonials')}>
          {c.testimonials.length === 0 ? <p className="muted">Ainda não há testemunhos.</p> : (
            <div className="stack" style={{ gap: 32 }}>
              {c.testimonials.map((t, i) => {
                const upd = (v: Partial<typeof t>) => patch('testimonials', c.testimonials.map((x, j) => j === i ? { ...x, ...v } : x));
                return (
                  <div key={i} className="stack">
                    <Field as="textarea" rows={3} label="Citação" value={t.text} onChange={e => upd({ text: e.target.value })} />
                    <div className="grid grid--2">
                      <Field label="Autor" value={t.author} onChange={e => upd({ author: e.target.value })} />
                      <Field label="Contexto" value={t.role} onChange={e => upd({ role: e.target.value })} placeholder="Moradia, Matola" />
                    </div>
                    <div><Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => patch('testimonials', c.testimonials.filter((_, j) => j !== i))}>Remover</Button></div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === 'contacts' && (
        <Card title="Contactos" footer={saveBtn('contacts')}>
          <div className="grid grid--2">
            <Field label="Telefone" value={c.contacts.phone} onChange={e => patch('contacts', { phone: e.target.value })} placeholder="+258 84 000 0000" />
            <Field label="WhatsApp" value={c.contacts.whatsapp} onChange={e => patch('contacts', { whatsapp: e.target.value })} />
            <Field label="Email" type="email" value={c.contacts.email} onChange={e => patch('contacts', { email: e.target.value })} />
            <Field label="Morada" value={c.contacts.address} onChange={e => patch('contacts', { address: e.target.value })} />
            <Field label="Instagram" value={c.contacts.instagram} onChange={e => patch('contacts', { instagram: e.target.value })} placeholder="https://instagram.com/…" />
            <Field label="Facebook" value={c.contacts.facebook} onChange={e => patch('contacts', { facebook: e.target.value })} />
          </div>
        </Card>
      )}
    </>
  );
}
