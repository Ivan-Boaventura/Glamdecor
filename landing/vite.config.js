import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  base: '/',
  // Em produção o servidor troca __SITE_URL__ pelo domínio; em desenvolvimento usa-se o localhost.
  plugins: command === 'serve' ? [{
    name: 'site-url',
    transformIndexHtml: html => html.replaceAll('__SITE_URL__', 'http://localhost:5175')
  }] : [],
  server: {
    port: 5175,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000'
    }
  },
  build: { chunkSizeWarningLimit: 700 }
}));
