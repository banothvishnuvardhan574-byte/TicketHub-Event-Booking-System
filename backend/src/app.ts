import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from './db';
import { createAuthMiddleware } from './middleware/auth';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { HttpError } from './utils/httpError';

export interface CreateAppOptions {
  dbPath?: string;
  jwtSecret?: string;
}

export interface CreatedApp {
  app: express.Express;
  db: DatabaseSync;
}

/**
 * Application factory: builds the Express app around a given SQLite database
 * file. Tests pass a temporary file per suite, giving full isolation.
 */
export function createApp(options: CreateAppOptions = {}): CreatedApp {
  const dbPath =
    options.dbPath ??
    process.env.DATABASE_PATH ??
    path.join(__dirname, '..', 'data', 'events.db');
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET ?? 'dev-secret-change-me-in-production';

  const db = createDatabase(dbPath);
  const auth = createAuthMiddleware(db, jwtSecret);

  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
  app.get('/', (_req, res) =>
    res.json({ name: 'Event Ticket Booking API', health: '/api/health', docs: 'See README.md' }),
  );

  app.use('/api/auth', createAuthRouter(db, auth));
  app.use('/api/events', createEventRouter(db, auth));
  app.use('/api/bookings', createBookingRouter(db, auth));

  app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));

  // Central error handler: every domain error carries its HTTP status/message.
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, message: err.message });
    }
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint/i.test(String(err?.message ?? ''))) {
      const message = 'A record with this unique value already exists';
      return res.status(409).json({ error: message, message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON', message: 'Request body must be valid JSON' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error', message: 'Internal server error' });
  });

  return { app, db };
}
