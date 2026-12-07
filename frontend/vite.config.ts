import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900 }, // the chart library is large; this is fine for an internal tool
  server: {
    port: 5173,
    // In development, forward /api requests to the backend, so the browser sees one origin
    // and no CORS setup is needed.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});