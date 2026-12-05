import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/** Express in development; matches the server's default PORT (server/.env.example). */
const API_PROXY_TARGET = 'http://localhost:3000';

export default defineConfig({
  plugins: [vue()],
  server: {
    // Fixed port so the dev URL never drifts; it also matches the server's CORS_ORIGIN default.
    port: 5173,
    strictPort: true,
    // The browser only talks to the Vite origin; Vite forwards /api to Express server-side,
    // so development needs no CORS.
    proxy: {
      '/api': API_PROXY_TARGET,
    },
  },
});
