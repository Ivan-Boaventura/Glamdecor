export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) { onUnauthorized = fn; }

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${url}`, {
    method,
    credentials: 'same-origin',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/auth/login')) onUnauthorized();
    throw new ApiError(res.status, data.error || 'Não foi possível concluir o pedido.');
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body ?? {}),
  del: <T>(url: string) => request<T>('DELETE', url)
};

// Upload com progresso (fetch não expõe progresso de envio).
export function upload<T>(url: string, form: FormData, onProgress?: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${url}`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = e => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data: any = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* resposta vazia */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else {
        if (xhr.status === 401) onUnauthorized();
        reject(new ApiError(xhr.status, data.error || 'Falha no carregamento.'));
      }
    };
    xhr.onerror = () => reject(new ApiError(0, 'Sem ligação ao servidor.'));
    xhr.send(form);
  });
}

/* ---------- Tipos ---------- */
export type User = { id: number; name: string; email: string };
export type AppUser = User & { created_at: string };
export type ImageUrls = { lg: string; '3x2': string; '4x5': string; thumb: string };
export type Img = {
  id: number; project_id: number | null; file: string; original_name: string; width: number; height: number;
  bytes: number; caption: string | null; alt: string | null; position: number; urls: ImageUrls;
};
export type Project = {
  id: number; title: string; category: string | null; place: string | null; year: number | null; area: string | null;
  description: string | null; status: 'rascunho' | 'publicado' | 'arquivado'; featured: boolean;
  cover_image_id: number | null; position: number; created_at: string; updated_at: string;
};
export type ProjectRow = Project & { image_count: number; cover: ImageUrls | null };
export type ProjectFull = Project & { images: Img[]; cover: Img | null };
export type Client = {
  id: number; name: string; email: string | null; phone: string | null; address: string | null;
  nuit: string | null; notes: string | null; created_at: string; quote_count?: number;
};
export type Product = {
  id: number; name: string; ref: string | null; category: string | null; unit: string | null;
  price: number; description: string | null; active: boolean; created_at: string; updated_at: string;
  image_id: number | null; image: ImageUrls | null;
};
export type QuoteLine = { id?: number; description: string; note: string | null; qty: number; unit: string | null; price: number };
export type Quote = {
  id: number; ref: string; client_id: number | null; client_name: string | null; title: string;
  status: 'rascunho' | 'enviada' | 'aceite' | 'rejeitada' | 'expirada'; discount: number; discount_type: 'valor' | 'percent'; vat_rate: number;
  valid_until: string | null; notes: string | null; sent_at: string | null; created_at: string; updated_at: string;
  subtotal: number; discount_amount: number; vat: number; total: number;
};
export type QuoteFull = Quote & {
  items: QuoteLine[]; client_email: string | null; client_phone: string | null; client_address: string | null; client_nuit: string | null;
};
export type Service = { title: string; text: string; tags: string[] };
export type TestimonialT = { author: string; role: string; text: string };
export type Content = {
  hero: { overline: string; title: string; lede: string; cta: string; image_id: number | null; image?: ImageUrls | null };
  about: { title: string; body: string; image_id?: number | null; image?: ImageUrls | null };
  services: Service[];
  process: { title: string; text: string }[];
  testimonials: TestimonialT[];
  contacts: { phone: string; whatsapp: string; email: string; address: string; instagram: string; facebook: string };
  settings: { vat_rate: number; quote_validity_days: number; company_nuit: string; bank_details: string; technician?: string };
};
export type Stats = {
  projects_published: number; projects_draft: number; images: number; images_missing_text: number;
  quotes_open: number; quotes_draft: number; quotes_accepted_year: number; accepted_total_year: number; clients: number;
};
