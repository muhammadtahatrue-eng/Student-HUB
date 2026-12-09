import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { buildConnectorRouter, buildWellKnownRouter } from './server/connectorRouter.ts';
import { buildSeoRouter } from './server/seoRouter.ts';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');

async function startServer() {
  const app = express();

  // Behind Render / Cloud Run / Fly.io reverse proxies
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.json({ limit: '1mb' }));

  // CORS headers for public OpenAPI / OAuth discovery / Remote MCP endpoints
  // (Protected user-session management endpoints reject cross-origin preflight)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqPath = req.path || '';
    const isAiConnectorPublicEndpoint =
      reqPath.startsWith('/.well-known/') ||
      reqPath === '/api/connector/health' ||
      reqPath === '/api/connector/openapi.json' ||
      reqPath === '/api/connector/mcp' ||
      reqPath.startsWith('/api/connector/oauth/') ||
      reqPath.startsWith('/api/connector/notes/');

    if (isAiConnectorPublicEndpoint) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, x-api-key, Mcp-Session-Id, Accept'
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'WWW-Authenticate, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset'
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }

    next();
  });

  // Mount OAuth 2.1 /.well-known discovery metadata & AI Connector / Remote MCP API
  app.use('/.well-known', buildWellKnownRouter());
  app.use('/api/connector', buildConnectorRouter());

  // Attach Vite dev middleware when running `npm run dev`, otherwise serve built /dist assets + dynamic SEO
  const useViteDev =
    process.env.USE_VITE_DEV === 'true' ||
    (!fs.existsSync(DIST_INDEX) && process.env.NODE_ENV !== 'production');

  const seoRouter = buildSeoRouter(DIST_INDEX);
  app.get('/robots.txt', seoRouter);
  app.get('/sitemap.xml', seoRouter);

  if (useViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(DIST_INDEX)) {
    app.use(seoRouter);
    app.use(
      express.static(DIST_DIR, {
        index: false,
        maxAge: '1h'
      })
    );

    // SPA client-side routing fallback for non-API/non-well-known paths
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) {
        next();
        return;
      }
      res.sendFile(DIST_INDEX);
    });
  } else {
    app.get('/', (_req: Request, res: Response) => {
      res.status(200).json({ status: 'ok', message: 'Xeusar API server running (run npm run build for UI).' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Xeusar server + Remote MCP connector listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Xeusar server:', err);
  process.exit(1);
});
