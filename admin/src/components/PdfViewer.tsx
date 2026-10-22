import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Notice, Skeleton } from './ui';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// Desenha cada página do PDF num canvas — funciona mesmo sem leitor de PDF no browser (Android, apps).
export default function PdfViewer({ url }: { url: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | string>('loading');

  useEffect(() => {
    let cancelled = false;
    const host = ref.current!;
    host.innerHTML = '';
    setState('loading');
    const task = pdfjs.getDocument({ url, withCredentials: true });
    task.promise.then(async pdf => {
      const ratio = window.devicePixelRatio || 1;
      for (let n = 1; n <= pdf.numPages && !cancelled; n++) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(host.clientWidth - 2, 820) / base.width;
        const vp = page.getViewport({ scale: scale * ratio });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        canvas.style.width = `${vp.width / ratio}px`;
        canvas.className = 'pdf-page';
        host.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
      }
      if (!cancelled) setState('ready');
    }).catch(e => !cancelled && setState(e?.message || 'Não foi possível abrir o PDF.'));
    return () => { cancelled = true; task.destroy(); };
  }, [url]);

  return (
    <div className="pdf-view">
      {state === 'loading' && <Skeleton lines={8} height={22} />}
      {state !== 'loading' && state !== 'ready' && <Notice tone="danger">{state}</Notice>}
      <div ref={ref} className="pdf-pages" aria-label="Pré-visualização do PDF" />
    </div>
  );
}
