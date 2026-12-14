import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { getApiProxyTarget } from './apiProxy';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = getApiProxyTarget(process.env.PORT, env.PORT);

  return {
    plugins: [react()],
    server: { proxy: { '/api': apiTarget } },
    build: {
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          eventForm: resolve(import.meta.dirname, 'event-form.html')
        }
      }
    }
  };
});
