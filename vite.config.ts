import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // MapLibre starts its worker as an ES module, so the bundled worker has to be
  // one too (see src/map/worker.ts).
  worker: { format: 'es' },
  server: {
    host: true,
    port: 5173,
  },
});
