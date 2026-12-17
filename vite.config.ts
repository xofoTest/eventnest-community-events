import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { getApiProxyTarget } from './apiProxy';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = getApiProxyTarget(process.env.API_PORT, env.API_PORT);
  const frontendPort = Number(process.env.PORT ?? env.PORT ?? 5173);

  return {
    plugins: [react()],
    server: { port: frontendPort, proxy: { '/api': apiTarget } },
    build: {
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          eventForm: resolve(import.meta.dirname, 'event-form.html'),
          discovery: resolve(import.meta.dirname, 'discover.html'),
          eventDetails: resolve(import.meta.dirname, 'event-details.html')
        }
      }
    }
  };
});
