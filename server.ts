import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';
import { loadConfig } from './server/config.ts';
import { openDatabase } from './server/db/database.ts';
import { createPhotoStore } from './server/scans/photoStore.ts';
import { seed } from './server/seed.ts';

async function startServer() {
  const config = loadConfig();
  const db = await openDatabase({
    sqlitePath: config.sqlitePath,
    databaseUrl: config.databaseUrl,
    isVercel: config.isVercel,
  });
  const photoStore = createPhotoStore(config);

  if (config.enableDemoSeed) {
    await seed(db, photoStore);
  }

  const { app } = createApiApp({ db, config, photoStore });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `Smart Livestock berjalan di http://0.0.0.0:${config.port} (db: ${db.dialect})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
