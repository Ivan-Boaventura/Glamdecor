import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { SERVER_ROOT, UPLOAD_DIR } from './db.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import contentRoutes from './routes/content.js';
import clientRoutes from './routes/clients.js';
import quoteRoutes from './routes/quotes.js';
import productRoutes from './routes/products.js';
import publicRoutes from './routes/public.js';
import statsRoutes from './routes/stats.js';
import userRoutes from './routes/users.js';

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/projects', requireAuth, projectRoutes);
app.use('/api/content', requireAuth, contentRoutes);
app.use('/api/clients', requireAuth, clientRoutes);
app.use('/api/quotes', requireAuth, quoteRoutes);
app.use('/api/products', requireAuth, productRoutes);
app.use('/api/stats', requireAuth, statsRoutes);
app.use('/api/users', requireAuth, userRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

// Em produção o próprio servidor entrega o painel compilado.
const adminDist = path.resolve(SERVER_ROOT, '../admin/dist');
if (fs.existsSync(adminDist)) {
  app.use('/admin', express.static(adminDist));
  app.get('/admin/*', (req, res) => res.sendFile(path.join(adminDist, 'index.html')));
}

// A landing page compilada fica na raiz do site.
const landingDist = path.resolve(SERVER_ROOT, '../landing/dist');
if (fs.existsSync(landingDist)) {
  app.use('/assets', express.static(path.join(landingDist, 'assets'), { maxAge: '1y', immutable: true }));
  // As etiquetas Open Graph precisam de URLs absolutos: o domínio entra aqui, a partir do pedido.
  app.get(['/', '/index.html'], (req, res) => {
    const page = fs.readFileSync(path.join(landingDist, 'index.html'), 'utf8'); // lido a cada pedido: segue os novos builds
    const proto = (req.get('x-forwarded-proto') || req.protocol).split(',')[0].trim();
    const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    const origin = /^[\w.-]+(:\d+)?$/.test(host) ? `${proto === 'https' ? 'https' : 'http'}://${host}` : '';
    res.set('Cache-Control', 'no-cache').type('html').send(page.replaceAll('__SITE_URL__', origin));
  });
  app.use(express.static(landingDist, { index: false }));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Erro interno do servidor.' });
});

const port = Number(process.env.PORT || 4000);
// Em desenvolvimento (node --watch, Windows) o processo anterior pode ainda segurar a porta por instantes.
function listen(attempt = 1) {
  const server = app.listen(port, () => console.log(`API Glam Decor em http://localhost:${port}`));
  server.on('error', err => {
    if (err.code === 'EADDRINUSE' && attempt < 20) setTimeout(() => listen(attempt + 1), 500);
    else throw err;
  });
}
listen();
