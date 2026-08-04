import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages serves a project site from a subpath. The deploy workflow sets
  // PAGES_BASE; local dev and preview stay at the root.
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
  // MapLibre starts its worker as an ES module, so the bundled worker has to be
  // one too (see src/map/worker.ts).
  worker: { format: 'es' },
  server: {
    host: true,
    port: 5173,
  },
});
