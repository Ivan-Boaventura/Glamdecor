// Paletas de destaque do painel. Cada uma substitui a cor de ação (terracotta), o dourado decorativo
// (brass/gold) e o preto da barra lateral, nos dois temas. As restantes cores do sistema ficam iguais.
// Texto sobre a cor de ação cumpre 4,5:1 em ambos os temas.

type Mode = {
  accent: string; strong: string; tint: string; on: string;
  deco: string; gold: string; rail: string; railActive: string;
};
export type Palette = { id: string; name: string; light: Mode; dark: Mode };

export const PALETTES: Palette[] = [
  {
    id: 'glam', name: 'Glam',
    light: { accent: '#a24e2c', strong: '#853f22', tint: '#f6e6dc', on: '#fff8f3', deco: '#8a6a26', gold: '#b38f51', rail: '#111010', railActive: 'rgba(179, 143, 81, 0.16)' },
    dark: { accent: '#e08a5f', strong: '#f0a37c', tint: '#33201a', on: '#241208', deco: '#d4ab5e', gold: '#cfad66', rail: '#0c0b0a', railActive: 'rgba(207, 173, 102, 0.16)' }
  },
  {
    id: 'esmeralda', name: 'Esmeralda',
    light: { accent: '#0d6e52', strong: '#09553f', tint: '#d9f0e6', on: '#ffffff', deco: '#11734f', gold: '#4fd1a0', rail: '#05211a', railActive: 'rgba(79, 209, 160, 0.16)' },
    dark: { accent: '#3fcf9c', strong: '#74e0b9', tint: '#0f2a20', on: '#03140e', deco: '#5fd6aa', gold: '#5fd6aa', rail: '#041a14', railActive: 'rgba(95, 214, 170, 0.16)' }
  },
  {
    id: 'safira', name: 'Safira',
    light: { accent: '#1d4fc4', strong: '#163d99', tint: '#e0e8fb', on: '#ffffff', deco: '#1f52c9', gold: '#86a9ff', rail: '#09122e', railActive: 'rgba(134, 169, 255, 0.18)' },
    dark: { accent: '#7ea4ff', strong: '#a8c1ff', tint: '#131e3b', on: '#060b1c', deco: '#93b3ff', gold: '#93b3ff', rail: '#070e24', railActive: 'rgba(147, 179, 255, 0.16)' }
  },
  {
    id: 'rubi', name: 'Rubi',
    light: { accent: '#b3163f', strong: '#8c1131', tint: '#fadfe6', on: '#ffffff', deco: '#ab1a40', gold: '#ff8aa6', rail: '#22060e', railActive: 'rgba(255, 138, 166, 0.16)' },
    dark: { accent: '#ff6f92', strong: '#ff9cb3', tint: '#36111b', on: '#1f0309', deco: '#ff8fab', gold: '#ff8fab', rail: '#1a050b', railActive: 'rgba(255, 143, 171, 0.16)' }
  },
  {
    id: 'ambar', name: 'Âmbar',
    light: { accent: '#9a5000', strong: '#7a3f00', tint: '#fbe8cf', on: '#ffffff', deco: '#8f4c00', gold: '#ffb547', rail: '#1f1304', railActive: 'rgba(255, 181, 71, 0.16)' },
    dark: { accent: '#ffad47', strong: '#ffc47c', tint: '#33220b', on: '#1c0f00', deco: '#ffb85c', gold: '#ffb85c', rail: '#170e03', railActive: 'rgba(255, 184, 92, 0.16)' }
  },
  {
    id: 'ametista', name: 'Ametista',
    light: { accent: '#6c2fb8', strong: '#552492', tint: '#ede1fb', on: '#ffffff', deco: '#6c2fb8', gold: '#c7a0ff', rail: '#150a26', railActive: 'rgba(199, 160, 255, 0.18)' },
    dark: { accent: '#b98aff', strong: '#d0aeff', tint: '#251638', on: '#12061f', deco: '#c49dff', gold: '#c49dff', rail: '#10071d', railActive: 'rgba(196, 157, 255, 0.16)' }
  }
];

const vars = (m: Mode) => `
  --terracotta: ${m.accent}; --terracotta-strong: ${m.strong}; --terracotta-tint: ${m.tint};
  --on-terracotta: ${m.on}; --focus: ${m.strong}; --brass: ${m.deco}; --gold: ${m.gold};
  --obsidian: ${m.rail}; --rail-active: ${m.railActive};`;

// Uma folha de estilo gerada a partir dos dados: [data-accent] escolhe a paleta, [data-theme] o modo.
export function paletteCss() {
  return PALETTES.filter(p => p.id !== 'glam').map(p => {
    const sel = `:root[data-accent="${p.id}"]`;
    return `${sel} {${vars(p.light)}\n}
@media (prefers-color-scheme: dark) { ${sel}:not([data-theme="light"]) {${vars(p.dark)}\n} }
${sel}[data-theme="dark"] {${vars(p.dark)}\n}`;
  }).join('\n');
}

const KEY = 'gd-accent';
export function savedAccent() {
  try { return localStorage.getItem(KEY) || 'glam'; } catch { return 'glam'; }
}
export function applyAccent(id: string) {
  if (id === 'glam') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = id;
  try { localStorage.setItem(KEY, id); } catch { /* sem armazenamento */ }
  window.dispatchEvent(new CustomEvent('gd-accent', { detail: id }));
}

export function installPalettes() {
  const style = document.createElement('style');
  style.dataset.palettes = '';
  style.textContent = paletteCss();
  document.head.appendChild(style);
  applyAccent(savedAccent());
}
