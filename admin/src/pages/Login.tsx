import { FormEvent, KeyboardEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useSession } from '../session';
import { Notice } from '../components/ui';

export default function Login() {
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.('CapsLock') ?? false);
  const base = import.meta.env.BASE_URL;

  return (
    <div className="login">
      <aside className="login__brand">
        <svg className="login__hex" viewBox="0 0 100 100" aria-hidden="true">
          <polygon points="50,2 91.6,26 91.6,74 50,98 8.4,74 8.4,26" />
          <polygon points="50,14 81.2,32 81.2,68 50,86 18.8,68 18.8,32" />
        </svg>
        <div className="login__brandinner">
          <img className="login__logo" src={`${base}logo.jpg`} alt="Glam Decor — O Rústico Redefinido Pelo Glamour" />
          <p className="login__tagline">Cotações, clientes, portfólio e o site — tudo num só lugar.</p>
        </div>
        <p className="login__foot">Estúdio de interiores · Maputo</p>
      </aside>

      <main className="login__form">
        <form className="login__card" onSubmit={submit}>
          <img className="login__mark" src={`${base}mark.png`} alt="" width={40} height={50} />
          <div className="login__head">
            <p className="overline">Painel do estúdio</p>
            <h1 className="login__title">Bem-vindo de volta</h1>
            <p className="login__sub">Entre com o seu email e palavra-passe.</p>
          </div>

          {error && <Notice tone="danger">{error}</Notice>}

          <div className="gd-field">
            <label className="gd-field__label" htmlFor="login-email">Email</label>
            <div className="lfield">
              <Mail className="lfield__icon" aria-hidden="true" />
              <input id="login-email" className="gd-input lfield__input" type="email" autoComplete="username" required autoFocus
                placeholder="nome@exemplo.com" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="gd-field">
            <label className="gd-field__label" htmlFor="login-password">Palavra-passe</label>
            <div className="lfield">
              <Lock className="lfield__icon" aria-hidden="true" />
              <input id="login-password" className="gd-input lfield__input lfield__input--eye" type={show ? 'text' : 'password'}
                autoComplete="current-password" required placeholder="••••••••" value={password}
                onChange={e => setPassword(e.target.value)} onKeyUp={checkCaps} onKeyDown={checkCaps} onBlur={() => setCaps(false)}
                aria-describedby={caps ? 'login-caps' : undefined} />
              <button type="button" className="lfield__eye" onClick={() => setShow(s => !s)}
                aria-label={show ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'} aria-pressed={show}
                title={show ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}>
                {show ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            {caps && <p className="login__caps" id="login-caps" role="status">Caps Lock está ativo.</p>}
          </div>

          <button type="submit" className="login__submit" disabled={busy}>
            {busy ? <><span className="login__spin" aria-hidden="true" /> A entrar…</> : <>Entrar <ArrowRight aria-hidden="true" /></>}
          </button>

          <a className="login__back" href="/"><ArrowLeft aria-hidden="true" /> Voltar ao site</a>
        </form>
      </main>
    </div>
  );
}
