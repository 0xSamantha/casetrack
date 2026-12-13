/// <reference types="vitest/config" />
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // The API port comes from <case-track>/.env (PORT); the dev proxy follows it
  // so the app can run when the default port 3000 is already in use.
  const env = loadEnv(mode, resolve(process.cwd(), '..'), '');
  const apiPort = process.env.PORT ?? env.PORT ?? '3000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});
