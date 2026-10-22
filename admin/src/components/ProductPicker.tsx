import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Product } from '../api';
import { useLoad } from '../useLoad';
import { Button, EmptyState, Field, Modal, Skeleton } from './ui';
import { money } from '../format';
import { ProductThumb } from '../pages/Products';

// Escolha de produtos do catálogo para acrescentar como linhas da cotação.
export default function ProductPicker({ onPick, onClose }: { onPick: (p: Product) => void; onClose: () => void }) {
  const { data } = useLoad<Product[]>('/products');
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Record<number, number>>({});
  const rows = (data || []).filter(p => p.active &&
    (!q || `${p.name} ${p.ref || ''} ${p.category || ''}`.toLowerCase().includes(q.toLowerCase())));
  const total = Object.values(added).reduce((a, b) => a + b, 0);

  return (
    <Modal wide title="Adicionar do catálogo" subtitle="Cada clique acrescenta uma linha. Ajuste a quantidade depois." onClose={onClose}
      footer={<Button onClick={onClose}>{total ? `Concluir (${total} adicionada${total > 1 ? 's' : ''})` : 'Fechar'}</Button>}>
      <div className="search" style={{ maxWidth: 'none' }}>
        <Search size={16} className="search__ico" />
        <Field aria-label="Procurar produto" autoFocus placeholder="Procurar por nome, referência ou categoria" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {!data ? <Skeleton /> : rows.length === 0 ? (
        <EmptyState title={data.length ? 'Nenhum produto encontrado' : 'O catálogo está vazio'}>
          {data.length ? 'Tente outro termo.' : 'Registe produtos na página Produtos.'}
        </EmptyState>
      ) : (
        <div className="picker">
          {rows.map(p => (
            <button key={p.id} type="button" className={`picker__item${added[p.id] ? ' picker__item--added' : ''}`}
              onClick={() => { onPick(p); setAdded(a => ({ ...a, [p.id]: (a[p.id] || 0) + 1 })); }}>
              <span className="picker__main">
                <ProductThumb p={p} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ fontWeight: 600, display: 'block' }}>{p.name}</span>
                  <span className="subtle">{[p.ref, p.category, p.unit && `por ${p.unit}`].filter(Boolean).join(' · ')}</span>
                </span>
              </span>
              <span className="row" style={{ flex: 'none', flexWrap: 'nowrap' }}>
                {added[p.id] && <span className="row subtle" style={{ color: 'var(--success)', gap: 4 }}><Check size={14} />{added[p.id]}×</span>}
                <span className="mono" style={{ fontWeight: 500 }}>{money(p.price)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
