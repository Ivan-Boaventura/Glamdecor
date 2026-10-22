import { FormEvent, useState } from 'react';
import { useSession } from '../session';
import { Button, Field, Notice } from '../components/ui';

export default function Login() {
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="login">
      <div className="login__brand">
        <img src={`${import.meta.env.BASE_URL}logo.jpg`} alt="Glam Decor — O Rústico Redefinido Pelo Glamour" />
      </div>
      <div className="login__form">
        <form className="login__box" onSubmit={submit}>
          <div className="stack" style={{ gap: 8 }}>
            <p className="overline">Painel administrativo</p>
            <h1 className="gd-pagehead__title">Entrar</h1>
          </div>
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label="Email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
          <Field label="Palavra-passe" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
          <Button type="submit" size="lg" block disabled={busy}>{busy ? 'A entrar…' : 'Entrar'}</Button>
        </form>
      </div>
    </div>
  );
}
