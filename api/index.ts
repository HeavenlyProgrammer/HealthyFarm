import type { IncomingMessage, ServerResponse } from 'node:http';
import type express from 'express';
import { createApiApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { openDatabase } from '../server/db/database.js';
import { createPhotoStore } from '../server/scans/photoStore.js';
import { seed } from '../server/seed.js';

let appPromise: Promise<express.Express> | null = null;

async function getApp(): Promise<express.Express> {
  if (!appPromise) {
    appPromise = (async () => {
      const config = loadConfig();
      const db = await openDatabase({
        sqlitePath: config.sqlitePath,
        databaseUrl: config.databaseUrl,
        isVercel: true,
      });
      const photoStore = createPhotoStore(config);

      if (config.enableDemoSeed) {
        await seed(db, photoStore);
      }

      const { app } = createApiApp({ db, config, photoStore });
      return app;
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  app(req, res);
}
