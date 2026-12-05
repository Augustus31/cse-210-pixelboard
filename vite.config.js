/**
 * Vite settings for local development.
 * The page asks the backend at /api/... . In production the worker and the page share
 * one domain. With `npm run dev` they are two servers, so Vite sends /api requests
 * to the worker that `npm run dev` in worker/ starts.
 */
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
});