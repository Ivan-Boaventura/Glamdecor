// Componentes do design system Glam Decor, portados do bundle para React + TypeScript.
// As classes gd-* vêm de styles/components.css.
import React, { useEffect, useId, useState } from 'react';
import { ChevronDown, ChevronUp, Inbox, ImageIcon, Upload, X } from 'lucide-react';
import { money } from '../format';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

export type Tone = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
export type QuoteStatus = 'rascunho' | 'enviada' | 'aceite' | 'rejeitada' | 'expirada';
export type PublishStatus = 'rascunho' | 'publicado' | 'arquivado';

/* ---------- Button ---------- */
type ButtonProps = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  icon?: React.ReactNode;
  iconEnd?: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = 'primary', size, block, icon, iconEnd, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('gd-btn', `gd-btn--${variant}`, size && size !== 'md' && `gd-btn--${size}`, block && 'gd-btn--block', className)}
      {...rest}
    >
      {icon && <span className="gd-btn__icon">{icon}</span>}
      {children}
      {iconEnd && <span className="gd-btn__icon">{iconEnd}</span>}
    </button>
  );
}

/* ---------- Field ---------- */
type FieldProps = {
  label?: string;
  as?: 'input' | 'textarea' | 'select';
  money?: boolean;
  options?: Array<{ value: string; label: string }>;
  hint?: string;
  error?: string;
  rows?: number;
  className?: string;
  children?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>, 'as'>;

export function Field({ label, as = 'input', money: isMoney, options, hint, error, rows, className, children, id, required, ...rest }: FieldProps) {
  const auto = useId();
  const fid = id || auto;
  const describedBy = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  const shared = {
    id: fid, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy,
    className: cx('gd-input', as === 'textarea' && 'gd-input--textarea', as === 'select' && 'gd-input--select',
      isMoney && 'gd-input--money', error && 'gd-input--invalid'),
    ...rest
  };
  let control: React.ReactNode;
  if (as === 'textarea') control = <textarea rows={rows || 4} {...(shared as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} />;
  else if (as === 'select') control = (
    <span className="gd-field__selectwrap">
      <select {...(shared as React.SelectHTMLAttributes<HTMLSelectElement>)}>
        {children || options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span className="gd-field__chev"><ChevronDown size={12} /></span>
    </span>
  );
  else control = <input type={rest.type || 'text'} {...(shared as React.InputHTMLAttributes<HTMLInputElement>)} />;

  return (
    <div className={cx('gd-field', className)}>
      {label && (
        <label className="gd-field__label" htmlFor={fid}>
          {label}{required && <span className="gd-field__req" aria-hidden="true">*</span>}
        </label>
      )}
      {control}
      {error ? <p className="gd-field__error" id={`${fid}-err`}>{error}</p>
        : hint ? <p className="gd-field__hint" id={`${fid}-hint`}>{hint}</p> : null}
    </div>
  );
}

/* ---------- Badge ---------- */
export const STATUS: Record<string, { tone: Tone; label: string }> = {
  rascunho: { tone: 'default', label: 'Rascunho' },
  enviada: { tone: 'info', label: 'Enviada' },
  aceite: { tone: 'success', label: 'Aceite' },
  rejeitada: { tone: 'danger', label: 'Rejeitada' },
  expirada: { tone: 'warning', label: 'Expirada' },
  publicado: { tone: 'success', label: 'Publicado' },
  arquivado: { tone: 'default', label: 'Arquivado' }
};

export function Badge({ status, tone, dot, className, children }: {
  status?: string; tone?: Tone; dot?: boolean; className?: string; children?: React.ReactNode;
}) {
  const s = status ? STATUS[status] : undefined;
  const t = tone || s?.tone || 'default';
  return (
    <span className={cx('gd-badge', t !== 'default' && `gd-badge--${t}`, className)}>
      {dot && <span className="gd-badge__dot" />}
      {children ?? s?.label}
    </span>
  );
}

/* ---------- Card ---------- */
export function Card({ title, subtitle, actions, footer, className, children }: {
  title?: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode;
  className?: string; children: React.ReactNode;
}) {
  const hasHead = !!(title || actions);
  return (
    <section className={cx('gd-card', !hasHead && !footer && 'gd-card--pad', className)}>
      {hasHead && (
        <header className="gd-card__head">
          <div>
            <h3 className="gd-card__title">{title}</h3>
            {subtitle && <p className="gd-card__sub">{subtitle}</p>}
          </div>
          {actions && <div className="gd-pagehead__actions">{actions}</div>}
        </header>
      )}
      {hasHead || footer ? <div className="gd-card__body">{children}</div> : children}
      {footer && <footer className="gd-card__foot">{footer}</footer>}
    </section>
  );
}

/* ---------- StatTile ---------- */
export function StatTile({ label, value, numeric, note }: { label: string; value: React.ReactNode; numeric?: boolean; note?: React.ReactNode }) {
  return (
    <article className="gd-stat">
      <p className="gd-stat__label">{label}</p>
      <p className={cx('gd-stat__value', numeric && 'gd-stat__value--mono')}>{value}</p>
      {note && <p className="gd-stat__foot"><span>{note}</span></p>}
    </article>
  );
}

/* ---------- PageHeader ---------- */
export function PageHeader({ breadcrumbs = [], title, subtitle, actions }: {
  breadcrumbs?: Array<{ label: string; onClick?: () => void }>; title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <header className="gd-pagehead">
      <div>
        {breadcrumbs.length > 0 && (
          <nav className="gd-pagehead__crumbs" aria-label="Navegação estrutural">
            {breadcrumbs.map((c, i) => (
              <React.Fragment key={c.label}>
                {i > 0 && <span aria-hidden="true">/</span>}
                {c.onClick ? <button type="button" className="gd-pagehead__crumb gd-linkbtn" onClick={c.onClick}>{c.label}</button>
                  : <span>{c.label}</span>}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="gd-pagehead__title">{title}</h1>
        {subtitle && <p className="gd-pagehead__sub">{subtitle}</p>}
      </div>
      {actions && <div className="gd-pagehead__actions">{actions}</div>}
    </header>
  );
}

/* ---------- Tabs ---------- */
export function Tabs({ items, active, onChange }: {
  items: Array<{ id: string; label: string; count?: number }>; active: string; onChange: (id: string) => void;
}) {
  return (
    <div className="gd-tabs" role="tablist">
      {items.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === active}
          className={cx('gd-tabs__tab', t.id === active && 'gd-tabs__tab--active')} onClick={() => onChange(t.id)}>
          {t.label}{t.count != null && <span className="gd-tabs__badge">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- DataTable ---------- */
export type Column<R> = {
  key: string; label: string; numeric?: boolean; mono?: boolean; secondary?: boolean;
  align?: 'left' | 'right'; sortable?: boolean; render?: (row: R) => React.ReactNode;
};

export function DataTable<R extends { id?: number | string }>({ columns, rows, caption, sort, onSort, onRowClick, footer }: {
  columns: Column<R>[]; rows: R[]; caption?: string; sort?: string; onSort?: (k: string) => void;
  onRowClick?: (r: R) => void; footer?: React.ReactNode;
}) {
  return (
    <div className="gd-table-wrap">
      <div className="gd-table-scroll">
        <table className="gd-table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c.key} scope="col" style={c.align === 'right' || c.numeric ? { textAlign: 'right' } : undefined}>
                  {c.sortable && onSort ? (
                    <button type="button" className="gd-table__sort" aria-sort={sort === c.key ? 'ascending' : 'none'} onClick={() => onSort(c.key)}>
                      {c.label}{sort === c.key && <span className="gd-table__caret"><ChevronUp size={10} /></span>}
                    </button>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? i} className={onRowClick ? 'gd-table__row--link' : undefined}
                onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map(c => (
                  <td key={c.key}
                    className={cx(c.numeric && 'gd-table__num', c.mono && 'gd-table__ref', c.secondary && 'gd-table__sec')}
                    style={c.align === 'right' && !c.numeric ? { textAlign: 'right' } : undefined}>
                    {c.render ? c.render(r) : (r as Record<string, React.ReactNode>)[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer && <div className="gd-table__foot">{footer}</div>}
    </div>
  );
}

/* ---------- QuoteTable (só leitura) ---------- */
export type QuoteItem = { id?: number; description: string; note?: string | null; qty: number; unit?: string | null; price: number };

export type DiscountType = 'valor' | 'percent';

/** Mesmo cálculo do servidor: desconto em MT ou em % do subtotal, IVA sobre o valor já descontado. */
export function quoteTotals(items: QuoteItem[], discount = 0, vatRate = 0.16, discountType: DiscountType = 'valor') {
  const subtotal = items.reduce((a, it) => a + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const d = Math.max(0, Number(discount) || 0);
  const discountAmount = Math.min(subtotal, discountType === 'percent' ? subtotal * Math.min(d, 100) / 100 : d);
  const vat = (subtotal - discountAmount) * (Number(vatRate) || 0);
  return { subtotal, discountAmount, vat, total: subtotal - discountAmount + vat };
}

type TotalsInput = { items: QuoteItem[]; discount?: number; discountType?: DiscountType; vatRate?: number };

export function QuoteTable({ items, discount = 0, discountType = 'valor', vatRate = 0.16 }: TotalsInput) {
  return (
    <div className="gd-quotetab gd-table-wrap">
      <div className="gd-table-scroll">
        <table className="gd-table">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" style={{ textAlign: 'right' }}>Qtd</th>
              <th scope="col" style={{ textAlign: 'right' }}>Preço unit.</th>
              <th scope="col" style={{ textAlign: 'right' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id ?? i}>
                <td>
                  <span className="gd-quotetab__desc">{it.description}</span>
                  {it.note && <p className="gd-quotetab__note">{it.note}</p>}
                </td>
                <td className="gd-table__num">{String(it.qty).replace('.', ',')}{it.unit ? ` ${it.unit}` : ''}</td>
                <td className="gd-table__num">{money(it.price)}</td>
                <td className="gd-table__num">{money(it.qty * it.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <QuoteTotals items={items} discount={discount} discountType={discountType} vatRate={vatRate} />
    </div>
  );
}

export function QuoteTotals({ items, discount = 0, discountType = 'valor', vatRate = 0.16 }: TotalsInput) {
  const t = quoteTotals(items, discount, vatRate, discountType);
  return (
    <div className="gd-quotetab__totals">
      <div className="gd-quotetab__grid">
        <span className="gd-quotetab__k">Subtotal</span>
        <span className="gd-quotetab__v">{money(t.subtotal)}</span>
        {t.discountAmount > 0 && <>
          <span className="gd-quotetab__k">Desconto{discountType === 'percent' ? ` ${String(discount).replace('.', ',')}%` : ''}</span>
          <span className="gd-quotetab__v">-{money(t.discountAmount)}</span>
        </>}
        <span className="gd-quotetab__k">{vatRate > 0 ? `IVA ${Math.round(vatRate * 100)}%` : 'IVA'}</span>
        <span className="gd-quotetab__v">{vatRate > 0 ? money(t.vat) : 'Isento'}</span>
        <span className="gd-quotetab__rule" />
        <span className="gd-quotetab__tk">Total a pagar</span>
        <span className="gd-quotetab__tv">{money(t.total)}</span>
      </div>
    </div>
  );
}

/* ---------- MediaDropzone ---------- */
export type DropFile = { name: string; size?: string; thumb?: string; progress?: number; error?: string };

export function MediaDropzone({ title, hint, files = [], onFiles, multiple = true, accept = 'image/jpeg,image/webp,image/png', onDismiss }: {
  title?: string; hint?: string; files?: DropFile[]; onFiles: (f: File[]) => void; multiple?: boolean; accept?: string;
  onDismiss?: (name: string) => void;
}) {
  const [over, setOver] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  return (
    <div className={cx('gd-drop', over && 'gd-drop--over')}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); }}>
      <div className="gd-drop__ico"><Upload strokeWidth={1.5} /></div>
      <p className="gd-drop__title">{title || 'Arraste as fotografias do trabalho'}</p>
      <p className="gd-drop__hint">{hint || 'JPG, WebP ou PNG, mínimo 1600px no lado maior. Até 20 ficheiros.'}</p>
      <Button variant="secondary" size="sm" icon={<ImageIcon />} onClick={() => inputRef.current?.click()}>Escolher ficheiros</Button>
      <input ref={inputRef} type="file" hidden multiple={multiple} accept={accept}
        onChange={e => { if (e.target.files) onFiles(Array.from(e.target.files)); e.target.value = ''; }} />
      {files.length > 0 && (
        <ul className="gd-drop__list">
          {files.map((f, i) => (
            <li className="gd-drop__file" key={f.name + i}>
              {f.thumb ? <img className="gd-drop__thumb" src={f.thumb} alt="" /> : <span className="gd-drop__thumb" />}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="gd-drop__fname">{f.name}</span>
                {f.error && <span className="gd-drop__ferr">{f.error}</span>}
                {f.progress != null && f.progress < 100 && !f.error && (
                  <span className="gd-drop__bar"><span className="gd-drop__fill" style={{ width: `${f.progress}%` }} /></span>
                )}
              </span>
              <span className="gd-drop__fmeta">{f.progress != null && f.progress < 100 && !f.error ? `${f.progress}%` : f.size || ''}</span>
              {f.error ? <>
                <Badge tone="danger">Rejeitado</Badge>
                {onDismiss && <Button variant="ghost" size="sm" onClick={() => onDismiss(f.name)}>Remover</Button>}
              </> : f.progress === 100 ? <Badge tone="success">Carregado</Badge> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon, title, action, children }: { icon?: React.ReactNode; title: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="gd-empty">
      <div className="gd-empty__ico">{icon || <Inbox strokeWidth={1.5} />}</div>
      <p className="gd-empty__title">{title}</p>
      {children && <p className="gd-empty__text">{children}</p>}
      {action}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open = true, title, subtitle, wide, onClose, footer, children }: {
  open?: boolean; title: string; subtitle?: string; wide?: boolean; onClose: () => void; footer?: React.ReactNode; children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="gd-modal__scrim" onClick={onClose}>
      <div className={cx('gd-modal', wide && 'gd-modal--wide')} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <header className="gd-modal__head">
          <div>
            <h2 className="gd-modal__title">{title}</h2>
            {subtitle && <p className="gd-modal__sub">{subtitle}</p>}
          </div>
          <button type="button" className="gd-modal__x" onClick={onClose} aria-label="Fechar"><X size={16} /></button>
        </header>
        <div className="gd-modal__body">{children}</div>
        {footer && <footer className="gd-modal__foot">{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------- Skeleton (carregamento: mantém a altura, sem spinner) ---------- */
export function Skeleton({ lines = 3, height = 18 }: { lines?: number; height?: number }) {
  return (
    <div className="gd-skel" aria-busy="true" aria-label="A carregar">
      {Array.from({ length: lines }, (_, i) => <span key={i} style={{ height, width: `${90 - i * 12}%` }} />)}
    </div>
  );
}

/* ---------- Notice ---------- */
export function Notice({ tone = 'info', children }: { tone?: Exclude<Tone, 'default' | 'brand'>; children: React.ReactNode }) {
  return <div className={cx('gd-notice', `gd-notice--${tone}`)} role={tone === 'danger' ? 'alert' : 'status'}>{children}</div>;
}
