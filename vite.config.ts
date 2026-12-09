import 'dotenv/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function aiConnectorDevPlugin(): Plugin {
  return {
    name: 'xeusar-ai-connector-dev-api',
    async configureServer(server) {
      const express = (await import('express')).default;
      const { createConnectorRouter } = await import('./server/connectorRouter.ts');
      const { createWellKnownOAuthRouter } = await import('./server/remoteMcp.ts');
      const apiApp = express();
      apiApp.disable('x-powered-by');
      apiApp.set('trust proxy', true);
      apiApp.use(express.json({ limit: '1mb' }));
      apiApp.use('/.well-known', createWellKnownOAuthRouter());
      apiApp.use('/api/connector', createConnectorRouter());
      server.middlewares.use(apiApp);
    },
  };
}

export default defineConfig(() => {
  return {
    base: process.env.BASE_URL || '/',
    plugins: [react(), tailwindcss(), aiConnectorDevPlugin()],
    build: {
      rollupOptions: {
        output: {
          entryFileNames: 'assets/app.js',
          chunkFileNames: 'assets/[name].js',
          assetFileNames: 'assets/app.[ext]',
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
