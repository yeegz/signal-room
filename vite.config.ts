/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  root: 'client',
  // GitHub Pages serves the site under /signal-room/; local dev and `npm start` stay at /.
  base: process.env.BASE_PATH ?? '/',
  test: { root: import.meta.dirname, include: ['shared/**/*.test.ts'] },
  publicDir: 'public',
  plugins: [react()],
  resolve: { alias: { '@shared': path.resolve(import.meta.dirname, 'shared') } },
  server: {
    port: 5173,
    proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true } },
  },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
