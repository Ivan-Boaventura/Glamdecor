import { QuoteFull } from './api';
import { date, money } from './format';

type Toast = (msg: string, tone?: 'success' | 'danger' | 'info') => void;

/** Número em formato internacional para o wa.me. Números moçambicanos de 9 dígitos (8x…) ganham o 258. */
export function waNumber(phone?: string | null) {
  const d = (phone || '').replace(/\D/g, '').replace(/^00/, '');
  if (/^8\d{8}$/.test(d)) return `258${d}`;
  return d;
}

function message(q: QuoteFull) {
  const first = (q.client_name || '').split(/\s+/)[0];
  return [
    `Olá${first ? ` ${first}` : ''}, segue a cotação ${q.ref} da Glam Decor${q.title ? ` para ${q.title}` : ''}.`,
    '',
    `Total: ${money(q.total)}`,
    `Válida até ${date(q.valid_until)}.`,
    '',
    'Qualquer dúvida, estamos à disposição.'
  ].join('\n');
}

/**
 * Envia a cotação pelo WhatsApp.
 * - Telemóvel: partilha o PDF direto (Web Share API), escolhendo o WhatsApp na folha de partilha.
 * - Computador: descarrega o PDF e abre a conversa no WhatsApp com a mensagem pronta.
 * `prepare` guarda e marca como enviada; devolve a cotação atualizada ou null para cancelar.
 */
export async function sendQuoteToWhatsApp(q: QuoteFull, prepare: () => Promise<QuoteFull | null>, toast: Toast) {
  const touch = window.matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function';
  // A janela abre já, dentro do clique; depois de esperas o navegador bloquearia o pop-up.
  const win = touch ? null : window.open('about:blank', '_blank');

  try {
    const ready = await prepare();
    if (!ready) { win?.close(); return; }

    const res = await fetch(`/api/quotes/${ready.id}/pdf?v=${Date.now()}`, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('Não foi possível gerar o PDF.');
    const file = new File([await res.blob()], `Cotacao-${ready.ref}.pdf`, { type: 'application/pdf' });
    const text = message(ready);

    if (touch && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text, title: `Cotação ${ready.ref}` });
        toast('Cotação enviada.');
        return;
      } catch (e) {
        if ((e as DOMException).name === 'AbortError') return;
        // Outro erro (ex.: o navegador perdeu o gesto do clique): segue pelo caminho do computador.
      }
    }

    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);

    const wa = `https://wa.me/${waNumber(ready.client_phone)}?text=${encodeURIComponent(text)}`;
    if (win) win.location.href = wa; else window.open(wa, '_blank');
    toast(ready.client_phone ? 'PDF descarregado. Anexe-o na conversa do WhatsApp.'
      : 'PDF descarregado. O cliente não tem telefone: escolha o contacto no WhatsApp.', 'info');
  } catch (e) {
    win?.close();
    throw e;
  }
}
