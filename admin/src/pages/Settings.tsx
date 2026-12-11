import { FormEvent, useEffect, useState } from 'react';
import { api, Content, User } from '../api';
import { useLoad } from '../useLoad';
import { useSession } from '../session';
import { Button, Card, Field, PageHeader, Skeleton } from '../components/ui';
import UsersCard from '../components/UsersCard';

export default function Settings() {
  const { user, setUser, toast } = useSession();
  const { data } = useLoad<Content>('/content');
  const [s, setS] = useState<Content['settings'] | null>(null);
  const [name, setName] = useState(user?.name || '');
  const [pw, setPw] = useState({ current: '', next: '' });

  useEffect(() => { if (data) setS(data.settings); }, [data]);

  const saveSettings = async () => {
    try { await api.put('/content/settings', s); toast('Definições guardadas.'); }
    catch (e) { toast((e as Error).message, 'danger'); }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setUser(await api.put<User>('/auth/me', { name, current_password: pw.current, new_password: pw.next || undefined }));
      setPw({ current: '', next: '' });
      toast('Perfil atualizado.');
    } catch (err) { toast((err as Error).message, 'danger'); }
  };

  return (
    <>
      <PageHeader breadcrumbs={[{ label: 'Conta' }]} title="Definições" />
      {!s ? <Skeleton /> : (
        <Card title="Cotações" subtitle="Valores por omissão para novas cotações." footer={<Button onClick={saveSettings}>Guardar</Button>}>
          <div className="stack">
            <div className="grid grid--2">
              <Field label="IVA (%)" type="number" step="0.01" value={Math.round(s.vat_rate * 10000) / 100}
                onChange={e => setS({ ...s, vat_rate: Number(e.target.value) / 100 })}
                hint="Taxa normal em Moçambique: 16% desde 2023. Confirme antes de emitir." />
              <Field label="Validade (dias)" type="number" value={s.quote_validity_days}
                onChange={e => setS({ ...s, quote_validity_days: Number(e.target.value) })} />
            </div>
            <div className="grid grid--2">
              <Field label="NUIT da empresa" value={s.company_nuit} onChange={e => setS({ ...s, company_nuit: e.target.value })} />
              <Field label="Técnico responsável" value={s.technician || ''} onChange={e => setS({ ...s, technician: e.target.value })}
                hint="Aparece no rodapé do PDF." />
            </div>
            <Field as="textarea" rows={4} label="Dados para pagamento" value={s.bank_details} onChange={e => setS({ ...s, bank_details: e.target.value })}
              hint="Aparecem no PDF da cotação. Uma linha por dado, no formato Nome: valor." />
          </div>
        </Card>
      )}
      <Card title="O meu perfil" subtitle={user?.email}>
        <form className="stack" onSubmit={saveProfile}>
          <Field label="Nome" value={name} onChange={e => setName(e.target.value)} />
          <div className="grid grid--2">
            <Field label="Palavra-passe atual" type="password" autoComplete="current-password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} />
            <Field label="Nova palavra-passe" type="password" autoComplete="new-password" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} hint="Mínimo 8 caracteres. Deixe em branco para manter." />
          </div>
          <div><Button type="submit" variant="secondary">Atualizar perfil</Button></div>
        </form>
      </Card>
      <UsersCard />
    </>
  );
}
