import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { applyAccent, PALETTES, savedAccent } from '../palettes';

export function useAccent() {
  const [accent, setAccent] = useState(savedAccent);
  useEffect(() => {
    const on = (e: Event) => setAccent((e as CustomEvent<string>).detail);
    window.addEventListener('gd-accent', on);
    return () => window.removeEventListener('gd-accent', on);
  }, []);
  return [accent, applyAccent] as const;
}

// Amostra: a barra lateral da paleta com a cor de ação e o dourado por cima.
export default function AccentPicker({ compact }: { compact?: boolean }) {
  const [accent, set] = useAccent();
  return (
    <div className={`swatches${compact ? ' swatches--compact' : ''}`} role="radiogroup" aria-label="Paleta de cores">
      {PALETTES.map(p => {
        const on = p.id === accent;
        return (
          <button key={p.id} type="button" role="radio" aria-checked={on} className={`swatch${on ? ' swatch--on' : ''}`}
            onClick={() => set(p.id)} title={p.name}>
            <span className="swatch__chip" style={{ background: p.light.rail }}>
              <span className="swatch__accent" style={{ background: p.light.accent }} />
              <span className="swatch__gold" style={{ background: p.light.gold }} />
              {on && <span className="swatch__check"><Check size={compact ? 12 : 14} /></span>}
            </span>
            {!compact && <span className="swatch__name">{p.name}</span>}
          </button>
        );
      })}
    </div>
  );
}
