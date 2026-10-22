import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { FileText, Image, Inbox, LayoutDashboard, LogOut, Menu, Moon, Package, Settings, Sun, Users, X } from 'lucide-react';
import { useSession } from '../session';
import { api, Stats } from '../api';
import AccentPicker from './AccentPicker';

type Item = { to: string; label: string; icon: React.ReactNode; count?: number };

function useTheme() {
  const [theme, setTheme] = useState<string>(() => {
    try { return localStorage.getItem('gd-theme') || ''; } catch { return ''; }
  });
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('gd-theme', theme); } catch { /* sem armazenamento */ }
  }, [theme]);
  const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  return { dark, toggle: () => setTheme(dark ? 'light' : 'dark') };
}

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useSession();
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const loc = useLocation();
  const { dark, toggle } = useTheme();
  const base = import.meta.env.BASE_URL;

  useEffect(() => { setOpen(false); api.get<Stats>('/stats').then(setStats).catch(() => {}); }, [loc.pathname]);

  // count só quando o número pede ação.
  const groups: Array<{ title?: string; items: Item[] }> = [
    { items: [{ to: '/', label: 'Início', icon: <LayoutDashboard /> }] },
    { title: 'Landing', items: [
      { to: '/conteudo', label: 'Conteúdo da página', icon: <FileText /> },
      { to: '/portfolio', label: 'Portfólio', icon: <Image />, count: stats?.images_missing_text || undefined }
    ] },
    { title: 'Comercial', items: [
      { to: '/cotacoes', label: 'Cotações', icon: <Inbox />, count: stats?.quotes_draft || undefined },
      { to: '/produtos', label: 'Produtos', icon: <Package /> },
      { to: '/clientes', label: 'Clientes', icon: <Users /> }
    ] },
    { title: 'Conta', items: [{ to: '/definicoes', label: 'Definições', icon: <Settings /> }] }
  ];

  return (
    <div className={`app${open ? ' app--open' : ''}`}>
      <header className="mbar">
        <button type="button" className="rail__icon" aria-label={open ? 'Fechar menu' : 'Abrir menu'} onClick={() => setOpen(o => !o)}>
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
        <NavLink to="/" className="mbar__brand"><img src={`${base}mark.png`} alt="" />GLAM DECOR</NavLink>
        <button type="button" className="rail__icon" onClick={toggle} aria-label={dark ? 'Tema claro' : 'Tema escuro'}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      <aside className="rail">
        <NavLink to="/" className="rail__brand">
          <img src={`${base}mark.png`} alt="" className="rail__mark" />
          <span className="rail__name">GLAM DECOR</span>
          <span className="rail__tag">O rústico redefinido pelo glamour</span>
        </NavLink>

        <nav className="rail__nav" aria-label="Navegação do painel">
          {groups.map((g, gi) => (
            <div className="rail__group" key={g.title || gi}>
              {g.title && <p className="rail__gtitle">{g.title}</p>}
              {g.items.map(it => (
                <NavLink key={it.to} to={it.to} end={it.to === '/'}
                  className={({ isActive }) => `rail__item${isActive ? ' rail__item--active' : ''}`}>
                  <span className="rail__ico">{it.icon}</span>
                  <span className="rail__label">{it.label}</span>
                  {it.count != null && <span className="rail__count">{it.count}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="rail__palette">
          <p className="rail__gtitle">Paleta</p>
          <AccentPicker compact />
        </div>

        <div className="rail__foot">
          <div className="rail__user">
            <span className="rail__avatar" aria-hidden="true">{initials(user?.name)}</span>
            <span className="rail__who">
              <span className="rail__uname">{user?.name}</span>
              <span className="rail__email">{user?.email}</span>
            </span>
          </div>
          <div className="rail__actions">
            <button type="button" className="rail__icon" onClick={toggle} aria-label={dark ? 'Tema claro' : 'Tema escuro'} title={dark ? 'Tema claro' : 'Tema escuro'}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" className="rail__icon" onClick={logout} aria-label="Sair" title="Sair"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="app__scrim" onClick={() => setOpen(false)} />

      <main className="main"><div className="main__inner">{children}</div></main>
    </div>
  );
}
