import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { getFirebaseDatabaseId, getFirebaseProjectId } from './firebaseAdmin.ts';
import { authRouter } from './routes/auth.ts';
import { COMPANY_TIMEZONE, getISTDateKey } from './utils/timezone.ts';

export function apiErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error('[Server Error]', err);
  if (res.headersSent) {
    return;
  }
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
}

export function mountApiRoutes(app: Express): void {
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'digital-brahmans-tracker',
      timezone: COMPANY_TIMEZONE,
      dateKeyIST: getISTDateKey(),
      firebaseProjectId: getFirebaseProjectId(),
      firebaseDatabaseId: getFirebaseDatabaseId(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', authRouter);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found or scheduled for a later implementation phase.',
      },
    });
  });
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  mountApiRoutes(app);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
      },
    });
  });

  app.use(apiErrorHandler);
  return app;
}
