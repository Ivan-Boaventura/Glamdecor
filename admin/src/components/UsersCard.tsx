import { FormEvent, useState } from 'react';
import { KeyRound, Trash2, UserPlus } from 'lucide-react';
import { api, AppUser } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Badge, Button, Card, Field, Modal, Skeleton } from './ui';
import { date } from '../format';

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// Gestão de quem entra no painel. Todos têm o mesmo acesso.
export default function UsersCard() {
  const { user: me, toast } = useSession();
  const { data, reload } = useLoad<AppUser[]>('/users');
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<AppUser | null>(null);
  const [removing, setRemoving] = useState<AppUser | null>(null);

  const remove = async () => {
    if (!removing) return;
    try { await api.del(`/users/${removing.id}`); toast(`Acesso de ${removing.name} removido.`); reload(); }
    catch (e) { toast((e as Error).message, 'danger'); }
    setRemoving(null);
  };

  return (
    <Card title="Utilizadores" subtitle="Quem pode entrar no painel. Todos têm acesso a tudo."
      actions={<Button variant="secondary" size="sm" icon={<UserPlus />} onClick={() => setCreating(true)}>Novo utilizador</Button>}>
      {!data ? <Skeleton /> : (
        <ul className="ulist">
          {data.map(u => (
            <li key={u.id} className="ulist__row">
              <span className="ulist__avatar" aria-hidden="true">{initials(u.name)}</span>
              <span className="ulist__who">
                <span className="ulist__name">{u.name}{u.id === me?.id && <Badge tone="brand">Você</Badge>}</span>
                <span className="ulist__meta">{u.email} · desde {date(u.created_at)}</span>
              </span>
              {u.id !== me?.id && (
                <span className="rowacts">
                  <button type="button" className="rowact" title="Redefinir palavra-passe" aria-label={`Redefinir palavra-passe de ${u.name}`}
                    onClick={() => setResetting(u)}><KeyRound /></button>
                  <button type="button" className="rowact rowact--danger" title="Remover acesso" aria-label={`Remover acesso de ${u.name}`}
                    disabled={data.length <= 1} onClick={() => setRemoving(u)}><Trash2 /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {creating && <NewUser onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
      {resetting && <ResetPassword u={resetting} onClose={() => setResetting(null)} />}

      <Modal open={!!removing} title="Remover este acesso?" onClose={() => setRemoving(null)}
        footer={<><Button variant="ghost" onClick={() => setRemoving(null)}>Cancelar</Button><Button variant="danger" onClick={remove}>Remover</Button></>}>
        {removing?.name} ({removing?.email}) deixa de conseguir entrar no painel, com efeito imediato.
        As cotações, produtos e conteúdos ficam como estão.
      </Modal>
    </Card>
  );
}

function NewUser({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { toast } = useSession();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.post('/users', f); toast(`Utilizador ${f.name} criado.`); onSaved(); }
    catch (err) { toast((err as Error).message, 'danger'); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Novo utilizador" subtitle="Partilhe a palavra-passe com a pessoa; ela pode mudá-la depois em Definições." onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" form="user-form" disabled={busy}>Criar utilizador</Button></>}>
      <form id="user-form" className="stack" onSubmit={submit}>
        <Field label="Nome" required autoFocus value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <Field label="Email" required type="email" autoComplete="off" value={f.email} onChange={e => setF({ ...f, email: e.target.value })}
          hint="É com este email que a pessoa entra." />
        <Field label="Palavra-passe inicial" required type="password" autoComplete="new-password" minLength={8}
          value={f.password} onChange={e => setF({ ...f, password: e.target.value })} hint="Mínimo 8 caracteres." />
      </form>
    </Modal>
  );
}

function ResetPassword({ u, onClose }: { u: AppUser; onClose: () => void }) {
  const { toast } = useSession();
  const [pw, setPw] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.put(`/users/${u.id}/password`, { password: pw }); toast(`Palavra-passe de ${u.name} redefinida.`); onClose(); }
    catch (err) { toast((err as Error).message, 'danger'); }
  };
  return (
    <Modal title="Redefinir palavra-passe" subtitle={`${u.name} · ${u.email}`} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" form="reset-form">Redefinir</Button></>}>
      <form id="reset-form" className="stack" onSubmit={submit}>
        <Field label="Nova palavra-passe" required autoFocus type="password" autoComplete="new-password" minLength={8}
          value={pw} onChange={e => setPw(e.target.value)} hint="Mínimo 8 caracteres. Comunique-a à pessoa." />
      </form>
    </Modal>
  );
}
