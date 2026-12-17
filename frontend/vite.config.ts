import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Під час розробки запити /api проксуються на бекенд (порт 4000).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});
