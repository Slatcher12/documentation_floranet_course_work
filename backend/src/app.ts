import cors from 'cors';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { adminRoutes } from './api/routes/admin';
import { authRoutes } from './api/routes/auth';
import { meRoutes } from './api/routes/me';
import { publicRoutes } from './api/routes/public';
import { errorHandler, notFound } from './api/middleware/errors';
import { Container, createContainer } from './container';

/** Створює Express-застосунок (окремо від server.ts — для тестів). */
export function createApp(container: Container = createContainer()) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
  app.use('/api/auth', authRoutes(container));
  app.use('/api/admin', adminRoutes(container));
  app.use('/api', publicRoutes(container));
  app.use('/api', meRoutes(container));
  app.use('/api', notFound);

  // У production бекенд роздає зібраний фронтенд (одна точка розгортання).
  const staticDir = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
  }

  app.use(errorHandler);
  return { app, container };
}
