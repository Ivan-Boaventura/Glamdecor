import { FormEvent, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { api, Client } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Button, DataTable, EmptyState, Field, Modal, PageHeader, Skeleton } from '../components/ui';

const EMPTY: Partial<Client> = { name: '', email: '', phone: '', address: '', nuit: '', notes: '' };

export function ClientForm({ initial, onSaved, onCancel }: { initial?: Partial<Client>; onSaved: (c: Client) => void; onCancel: () => void }) {
  const { toast } = useSession();
  const [f, setF] = useState<Partial<Client>>(initial || EMPTY);
  const set = (k: keyof Client) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const saved = f.id ? await api.put<Client>(`/clients/${f.id}`, f) : await api.post<Client>('/clients', f);
      toast('Cliente guardado.');
      onSaved(saved);
    } catch (err) { toast((err as Error).message, 'danger'); }
  };
  return (
    <Modal title={f.id ? 'Editar cliente' : 'Novo cliente'} onClose={onCancel}
      footer={<>
        {f.id && <Button variant="danger" style={{ marginRight: 'auto' }} onClick={async () => {
          await api.del(`/clients/${f.id}`); toast('Cliente removido.'); onSaved({ ...(f as Client), id: -1 });
        }}>Remover</Button>}
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" form="client-form">Guardar</Button>
      </>}>
      <form id="client-form" className="stack" onSubmit={submit}>
        <Field label="Nome" required autoFocus value={f.name || ''} onChange={set('name')} />
        <div className="grid grid--2">
          <Field label="Telefone" value={f.phone || ''} onChange={set('phone')} />
          <Field label="Email" type="email" value={f.email || ''} onChange={set('email')} />
        </div>
        <div className="grid grid--2">
          <Field label="Morada" value={f.address || ''} onChange={set('address')} />
          <Field label="NUIT" value={f.nuit || ''} onChange={set('nuit')} />
        </div>
        <Field as="textarea" rows={3} label="Notas" value={f.notes || ''} onChange={set('notes')} />
      </form>
    </Modal>
  );
}

export default function Clients() {
  const { data, reload } = useLoad<Client[]>('/clients');
  const [editing, setEditing] = useState<Partial<Client> | null>(null);

  return (
    <>
      <PageHeader title="Clientes" subtitle="Quem recebe cotações."
        actions={<Button icon={<Plus />} onClick={() => setEditing(EMPTY)}>Novo cliente</Button>} />
      {!data ? <Skeleton /> : data.length === 0 ? (
        <EmptyState icon={<Users strokeWidth={1.5} />} title="Ainda não há clientes"
          action={<Button variant="secondary" onClick={() => setEditing(EMPTY)}>Adicionar cliente</Button>} />
      ) : (
        <DataTable<Client> rows={data} caption="Clientes" onRowClick={c => setEditing(c)} columns={[
          { key: 'name', label: 'Nome' },
          { key: 'phone', label: 'Telefone', secondary: true, render: c => c.phone || '—' },
          { key: 'email', label: 'Email', secondary: true, render: c => c.email || '—' },
          { key: 'nuit', label: 'NUIT', mono: true, render: c => c.nuit || '—' },
          { key: 'quote_count', label: 'Cotações', numeric: true }
        ]} />
      )}
      {editing && <ClientForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}
