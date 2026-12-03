import type { IncomingMessage, ServerResponse } from 'node:http';
import type express from 'express';
import { createApiApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db/database.ts';
import { createPhotoStore } from './scans/photoStore.ts';
import { seed } from './seed.ts';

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
