import express from 'express';
import { createAdminRouter } from './admin/routes.js';
import { createAuthRouter } from './auth/routes.js';
import { loadConfig, type AppConfig } from './config.js';
import { createCowsRouter } from './cows/routes.js';
import type { Db } from './db/database.js';
import { errorHandler } from './http/errors.js';
import { createQuotaRouter } from './quota/routes.js';
import { createReferralsRouter } from './referrals/routes.js';
import { createPhotoStore, type PhotoStore } from './scans/photoStore.js';
import { createScansRouter } from './scans/routes.js';
import { createVaccinationsRouter } from './vaccinations/routes.js';
import { GeminiClassifier, type Classifier } from './vision/classifier.js';

export interface CreateAppOptions {
  db: Db;
  config?: AppConfig;
  classifier?: Classifier;
  photoStore?: PhotoStore;
  disableRateLimit?: boolean;
}

export function createApiApp(opts: CreateAppOptions): {
  app: express.Express;
  db: Db;
  config: AppConfig;
} {
  const config = opts.config ?? loadConfig();
  const db = opts.db;
  const classifier =
    opts.classifier ??
    new GeminiClassifier({
      apiKey: config.geminiApiKey,
      model: 'gemini-4-hydrogen',
      timeoutMs: 25000,
    });
  const photoStore = opts.photoStore ?? createPhotoStore(config);

  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res, next) => {
    try {
      await db.queryOne('SELECT 1 AS ok');
      res.json({ ok: true, db: db.dialect });
    } catch (err) {
      next(err);
    }
  });

  app.use(
    '/api/auth',
    createAuthRouter({
      db,
      jwtSecret: config.jwtSecret,
      disableRateLimit: opts.disableRateLimit,
    }),
  );

  app.use('/api/cows', createCowsRouter({ db, jwtSecret: config.jwtSecret }));

  app.use(
    '/api',
    createQuotaRouter({
      db,
      jwtSecret: config.jwtSecret,
      freeScansPerMonth: config.freeScansPerMonth,
    }),
  );

  app.use(
    '/api',
    createScansRouter({
      db,
      jwtSecret: config.jwtSecret,
      classifier,
      photoStore,
      freeScansPerMonth: config.freeScansPerMonth,
    }),
  );

  app.use('/api', createVaccinationsRouter({ db, jwtSecret: config.jwtSecret }));

  app.use('/api', createReferralsRouter({ db, jwtSecret: config.jwtSecret }));

  app.use('/api/admin', createAdminRouter({ db, jwtSecret: config.jwtSecret }));

  app.use(errorHandler);

  return { app, db, config };
}
