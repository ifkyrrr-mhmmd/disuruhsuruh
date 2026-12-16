import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

import { sessionHandler } from './api/session.js';

function installSession(server) {
  const url = loadEnv(server.config.mode, server.config.root).VITE_API_URL;
  server.middlewares.use('/api/session', sessionHandler(url || 'http://localhost:5000/api/v1', false));
}

export default defineConfig({
  plugins: [react(), {
    name: 'local-session',
    configureServer: installSession,
    configurePreviewServer: installSession,
  }],
  build: {
    // Keep lazy service thumbnails out of the initial JavaScript bundle.
    assetsInlineLimit: (file) => file.endsWith('.webp') ? false : undefined,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
});
