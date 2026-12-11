import '@fontsource/fraunces/300.css';
import '@fontsource/fraunces/300-italic.css';
import '@fontsource/fraunces/400.css';
import '@fontsource/karla/400.css';
import '@fontsource/karla/600.css';
import '@fontsource/karla/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Cria um elemento; o texto entra sempre como texto (nunca HTML). */
function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== '') n.append(c);
  return n;
}

$('#year').textContent = new Date().getFullYear();

// ---------------- Cena 3D (carregada à parte, o texto aparece primeiro) ----------------
// Telemóveis e aparelhos modestos recebem uma versão leve; com "poupança de dados" não há 3D.
const conn = navigator.connection || {};
const saveData = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
const lite = matchMedia('(max-width: 720px)').matches || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
let scene = null;
const stage = $('#stage');
if (saveData) stage.classList.add('is-fallback');
else import('./scene.js')
  .then(m => { scene = m.mountScene(stage, { reduced, lite }) || null; onScroll(); })
  .catch(() => stage.classList.add('is-fallback'));

// ---------------- Revelar ao entrar no ecrã ----------------
const revealer = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    const n = e.target;
    n.classList.add('is-in');
    revealer.unobserve(n);
    setTimeout(() => n.classList.add('is-done'), 1600);
  }
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
const reveal = n => (reduced ? n.classList.add('is-in', 'is-done') : revealer.observe(n));
$$('[data-reveal]').forEach(reveal);

// ---------------- Inclinação 3D dos cartões ----------------
function tilt(card, max = 9) {
  if (!finePointer || reduced) return card;
  let raf = 0;
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      card.style.setProperty('--ry', `${(x - 0.5) * max * 2}deg`);
      card.style.setProperty('--rx', `${(0.5 - y) * max * 2}deg`);
      card.style.setProperty('--gx', `${x * 100}%`);
      card.style.setProperty('--gy', `${y * 100}%`);
    });
  });
  card.addEventListener('pointerenter', () => card.classList.add('is-tilting'));
  card.addEventListener('pointerleave', () => {
    cancelAnimationFrame(raf);
    card.classList.remove('is-tilting');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
  return card;
}

// ---------------- Profundidade com o scroll ----------------
const nav = $('#nav');
const waFloat = $('#waFloat');
const hero = $('.hero');
const heroBg = $('#heroBg');
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const y = window.scrollY, vh = window.innerHeight;
    nav.classList.toggle('is-solid', y > 40);
    waFloat.classList.toggle('is-in', y > vh * 0.6);
    const p = Math.min(1, Math.max(0, y / (hero.offsetHeight || vh)));
    hero.style.setProperty('--p', p.toFixed(4));
    scene?.setScroll(p);
    if (reduced) return;
    if (heroBg) heroBg.style.transform = `translate3d(0, ${y * 0.35}px, 0) scale(${1.08 + p * 0.08})`;
    for (const n of $$('[data-depth]')) {
      const r = n.getBoundingClientRect();
      const off = (r.top + r.height / 2 - vh / 2) * Number(n.dataset.depth);
      n.style.setProperty('--depth-y', `${off.toFixed(1)}px`);
    }
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

// ---------------- Menu no telemóvel ----------------
const toggle = $('#navToggle');
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
});
$$('#navLinks a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
}));

// ---------------- Conteúdo da API ----------------
async function get(url) {
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    return r.ok ? r.json() : null;
  } catch { return null; }
}

function bindText(content) {
  for (const n of $$('[data-bind]')) {
    const [group, key] = n.dataset.bind.split('.');
    const v = content[group]?.[key];
    if (typeof v === 'string' && v.trim()) n.textContent = v;
  }
}

const digits = s => String(s || '').replace(/\D/g, '');
/** Número para o wa.me: os números moçambicanos de 9 dígitos (8x…) levam o indicativo 258. */
const waNumber = s => { const d = digits(s); return d.length === 9 && d.startsWith('8') ? `258${d}` : d; };
let contacts = {};
function ctaHref(c = contacts, text = 'Olá Glam Decor, gostaria de pedir uma cotação.') {
  if (waNumber(c.whatsapp)) return `https://wa.me/${waNumber(c.whatsapp)}?text=${encodeURIComponent(text)}`;
  if (c.email) return `mailto:${c.email}?subject=${encodeURIComponent('Pedido de cotação')}&body=${encodeURIComponent(text)}`;
  if (digits(c.phone)) return `tel:+${waNumber(c.phone)}`;
  return '#contacto';
}
const external = href => (href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {});

function renderServices(list = []) {
  const box = $('#services');
  box.replaceChildren(...list.filter(s => s.title).map((s, i) => {
    const card = h('article', { class: 'card', 'data-reveal': true, style: `--i:${i}` },
      h('div', { class: 'card__inner' },
        h('span', { class: 'card__num' }, String(i + 1).padStart(2, '0')),
        h('h3', { class: 'card__title' }, s.title),
        s.text ? h('p', { class: 'card__text' }, s.text) : null,
        s.tags?.length ? h('ul', { class: 'tags' }, s.tags.map(t => h('li', {}, t))) : null
      ),
      h('span', { class: 'card__glare', 'aria-hidden': 'true' })
    );
    reveal(card);
    return tilt(card);
  }));
}

function renderTestimonials(list = []) {
  const items = list.filter(t => t.text);
  const section = $('#testemunhos');
  section.hidden = !items.length;
  $$('[data-section="testemunhos"]').forEach(a => (a.hidden = !items.length));
  $('#testimonials').replaceChildren(...items.map((t, i) => {
    const q = h('figure', { class: 'quote', 'data-reveal': true, style: `--i:${i}` },
      h('blockquote', {}, `“${t.text}”`),
      h('figcaption', {}, h('strong', {}, t.author || 'Cliente'), t.role ? h('span', {}, t.role) : null)
    );
    reveal(q);
    return tilt(q, 5);
  }));
}

function renderContacts(c = {}) {
  contacts = c;
  const items = [];
  if (c.whatsapp) items.push(['WhatsApp', c.whatsapp, `https://wa.me/${waNumber(c.whatsapp)}`]);
  if (c.phone) items.push(['Telefone', c.phone, `tel:+${waNumber(c.phone)}`]);
  if (c.email) items.push(['Email', c.email, `mailto:${c.email}`]);
  if (c.address) items.push(['Morada', c.address, `https://maps.google.com/?q=${encodeURIComponent(c.address)}`]);
  if (c.instagram) items.push(['Instagram', c.instagram, `https://instagram.com/${c.instagram.replace(/^@|.*instagram\.com\//g, '')}`]);
  if (c.facebook) items.push(['Facebook', c.facebook.replace(/^https?:\/\/(www\.)?/, ''), /^https?:/.test(c.facebook) ? c.facebook : `https://facebook.com/${c.facebook}`]);
  $('#contacts').replaceChildren(...items.map(([k, v, href]) =>
    h('li', {}, h('span', { class: 'contact__k' }, k), h('a', { href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener' }, v))));
  const href = ctaHref(c);
  for (const a of [...$$('[data-cta]'), waFloat]) {
    a.href = href;
    if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
  }
  waFloat.hidden = !waNumber(c.whatsapp);
}

// ---------------- Sobre: fotografia ----------------
function renderAbout(about = {}) {
  if (!about.image) return;
  const img = $('#aboutImg');
  img.src = about.image['4x5'];
  img.srcset = `${about.image.thumb} 480w, ${about.image['4x5']} 1200w`;
  img.sizes = '(max-width: 820px) 70vw, 380px';
  img.alt = about.title || 'Glam Decor';
  img.loading = 'lazy';
  $('#aboutFrames').classList.add('has-photo');
}

// ---------------- Como trabalhamos ----------------
function renderProcess(list = []) {
  const steps = list.filter(s => s.title);
  $('#processo').hidden = !steps.length;
  $$('[data-section="processo"]').forEach(a => (a.hidden = !steps.length));
  $('#steps').replaceChildren(...steps.map((s, i) => {
    const li = h('li', { class: 'step', 'data-reveal': true, style: `--i:${i}` },
      h('span', { class: 'step__num' }, String(i + 1).padStart(2, '0')),
      h('h3', { class: 'step__title' }, s.title),
      s.text ? h('p', { class: 'step__text' }, s.text) : null
    );
    reveal(li);
    return li;
  }));
}

// ---------------- Catálogo ----------------
function renderCatalog(products = []) {
  $('#catalogo').hidden = !products.length;
  $$('[data-section="catalogo"]').forEach(a => (a.hidden = !products.length));
  if (!products.length) return;
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  const box = $('#products');
  const cards = products.map((p, i) => {
    const href = ctaHref(contacts, `Olá Glam Decor, gostaria de saber o preço de: ${p.name}.`);
    const card = h('article', { class: 'product', 'data-reveal': true, 'data-cat': p.category || '', style: `--i:${i % 4}` },
      h('div', { class: `product__media${p.image ? '' : ' product__media--empty'}` },
        p.image
          ? h('img', { src: p.image['4x5'], srcset: `${p.image.thumb} 480w, ${p.image['4x5']} 1200w`, sizes: '(max-width: 640px) 45vw, 280px', alt: p.name, loading: 'lazy', decoding: 'async' })
          : h('img', { src: '/mark.png', alt: '', class: 'product__mark' })),
      h('div', { class: 'product__body' },
        p.category ? h('span', { class: 'product__cat' }, p.category) : null,
        h('h3', { class: 'product__name' }, p.name),
        p.description ? h('p', { class: 'product__desc' }, p.description) : null,
        h('a', { class: 'product__ask', href, ...external(href) },
          h('span', {}, 'Pedir preço'), h('span', { 'aria-hidden': 'true' }, '→')))
    );
    reveal(card);
    return card;
  });
  box.replaceChildren(...cards);

  const filters = $('#catFilters');
  filters.hidden = cats.length < 2;
  const pick = cat => {
    for (const b of filters.children) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    for (const c of cards) c.hidden = cat !== '' && c.dataset.cat !== cat;
  };
  filters.replaceChildren(...['', ...cats].map(cat =>
    h('button', { type: 'button', class: 'chip', 'data-cat': cat, 'aria-pressed': String(cat === ''), onclick: () => pick(cat) }, cat || 'Tudo')));
}

// ---------------- Portfólio ----------------
function renderProjects(projects = []) {
  const list = projects.filter(p => p.cover);
  $('#portfolio').hidden = !list.length;
  $$('[data-section="portfolio"]').forEach(a => (a.hidden = !list.length));
  $('#projects').replaceChildren(...list.map((p, i) => {
    const meta = [p.category, p.place, p.year].filter(Boolean).join(' · ');
    const img = h('img', {
      src: p.cover.urls['4x5'], srcset: `${p.cover.urls.thumb} 480w, ${p.cover.urls['4x5']} 1200w`,
      sizes: '(max-width: 720px) 90vw, 400px', alt: p.cover.alt || p.title, loading: 'lazy', decoding: 'async'
    });
    const card = h('button', {
      class: `project${p.featured ? ' project--featured' : ''}`, type: 'button', 'data-reveal': true, style: `--i:${i % 3}`,
      'aria-label': `${p.title} — ver ${p.images.length} foto${p.images.length === 1 ? '' : 's'}`,
      onclick: () => openGallery(p)
    },
      h('span', { class: 'project__media' }, img),
      h('span', { class: 'project__info' },
        meta ? h('span', { class: 'project__meta' }, meta) : null,
        h('span', { class: 'project__title' }, p.title),
        p.area ? h('span', { class: 'project__area' }, `${p.area}`) : null
      ),
      h('span', { class: 'card__glare', 'aria-hidden': 'true' })
    );
    reveal(card);
    return tilt(card, 7);
  }));
}

const lb = $('#lightbox');
let gallery = [], idx = 0;
function show(i) {
  idx = (i + gallery.length) % gallery.length;
  const im = gallery[idx];
  const img = $('#lbImg');
  img.classList.remove('is-in');
  img.onload = () => img.classList.add('is-in');
  img.src = im.urls.lg;
  img.alt = im.alt || '';
  $('#lbCaption').textContent = [im.caption, gallery.length > 1 ? `${idx + 1} / ${gallery.length}` : ''].filter(Boolean).join('  ·  ');
  lb.classList.toggle('is-single', gallery.length < 2);
}
function openGallery(p) {
  gallery = p.images.length ? p.images : [p.cover];
  show(Math.max(0, gallery.findIndex(i => i.id === p.cover.id)));
  lb.showModal();
}
lb.addEventListener('click', e => {
  if (e.target === lb || e.target.closest('[data-close]')) lb.close();
  else if (e.target.closest('[data-prev]')) show(idx - 1);
  else if (e.target.closest('[data-next]')) show(idx + 1);
});
lb.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') show(idx - 1);
  if (e.key === 'ArrowRight') show(idx + 1);
});

// ---------------- Arranque ----------------
(async () => {
  const [content, projects, products] = await Promise.all([
    get('/api/public/content'), get('/api/public/projects'), get('/api/public/products')
  ]);
  if (content) {
    bindText(content);
    renderAbout(content.about);
    renderServices(content.services);
    renderProcess(content.process);
    renderTestimonials(content.testimonials);
    renderContacts(content.contacts);
    if (content.hero?.image?.lg) {
      heroBg.style.backgroundImage = `url("${content.hero.image.lg}")`;
      hero.classList.add('has-image');
    }
  } else {
    renderContacts();
  }
  renderProjects(projects || []);
  renderCatalog(products || []);
  onScroll();
})();
