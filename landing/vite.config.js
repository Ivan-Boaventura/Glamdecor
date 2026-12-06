import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  server: {
    port: 5175,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000'
    }
  },
  build: { chunkSizeWarningLimit: 700 }
});
