import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { apiErrorHandler, mountApiRoutes } from './server/app.ts';
import { COMPANY_TIMEZONE } from './server/utils/timezone.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' && fs.existsSync(path.resolve(__dirname, 'dist')));

async function startServer(): Promise<void> {
  const app = express();

  app.set('trust proxy', 1);
  mountApiRoutes(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  app.use(apiErrorHandler);

  app.listen(PORT, HOST, () => {
    console.log(`Digital Brahmans server running on http://${HOST}:${PORT} (${COMPANY_TIMEZONE})`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
