import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createConnectorRouter } from './server/connectorRouter.ts';
import { createWellKnownOAuthRouter } from './server/remoteMcp.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// Mount OAuth 2.1 / MCP well-known discovery metadata & AI Connector API
app.use('/.well-known', createWellKnownOAuthRouter());
app.use('/api/connector', createConnectorRouter());

// Serve built React static bundle in production
const distDir = path.resolve('dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }));
  app.get('*', (req: Request, res: Response) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) {
      res.status(404).json({ error: 'not_found', message: 'API route not found.' });
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[xeusar-server] Listening on http://0.0.0.0:${PORT}`);
});
