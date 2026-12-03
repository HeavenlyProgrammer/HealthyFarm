import express from 'express';
import { createAdminRouter } from './admin/routes.ts';
import { createAuthRouter } from './auth/routes.ts';
import { loadConfig, type AppConfig } from './config.ts';
import { createCowsRouter } from './cows/routes.ts';
import type { Db } from './db/database.ts';
import { errorHandler } from './http/errors.ts';
import { createQuotaRouter } from './quota/routes.ts';
import { createReferralsRouter } from './referrals/routes.ts';
import { createPhotoStore, type PhotoStore } from './scans/photoStore.ts';
import { createScansRouter } from './scans/routes.ts';
import { createVaccinationsRouter } from './vaccinations/routes.ts';
import { GeminiClassifier, type Classifier } from './vision/classifier.ts';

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
