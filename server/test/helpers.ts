import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createApiApp } from '../app.ts';
import { signToken, type UserRole } from '../auth/token.ts';
import { resetDb, type Db } from '../db/database.ts';
import { openSqliteDatabase } from '../db/sqlite.ts';
import { MemoryPhotoStore } from '../scans/photoStore.ts';
import { FakeClassifier } from '../vision/classifier.ts';

export const TEST_SECRET = 'test-jwt-secret';

export function createTestContext() {
  const db = openSqliteDatabase(':memory:');
  const classifier = new FakeClassifier();
  const photoStore = new MemoryPhotoStore();
  const { app } = createApiApp({
    db,
    classifier,
    photoStore,
    disableRateLimit: true,
    config: {
      port: 0,
      isVercel: false,
      sqlitePath: ':memory:',
      databaseUrl: '',
      jwtSecret: TEST_SECRET,
      geminiApiKey: 'test-key',
      uploadDir: './tmp-test-uploads',
      supabaseUrl: '',
      supabaseServiceRoleKey: '',
      supabaseStorageBucket: 'scan-photos',
      enableDemoSeed: false,
      freeScansPerMonth: 3,
      tz: 'Asia/Jakarta',
    },
  });

  return { db, classifier, photoStore, app };
}

export async function createTestUser(
  db: Db,
  opts: { role?: UserRole; email?: string; isPremium?: boolean; name?: string } = {},
) {
  const id = crypto.randomUUID();
  const role = opts.role ?? 'peternak';
  const email = opts.email ?? `${role}-${id.slice(0, 6)}@test.id`;
  const name = opts.name ?? `User ${role}`;
  const passwordHash = await bcrypt.hash('rahasia123', 4);
  const createdAt = new Date().toISOString();

  await db.execute(
    `INSERT INTO users (id, email, name, phone, password_hash, role, is_premium, created_at)
     VALUES (?, ?, ?, '081234567890', ?, ?, ?, ?)`,
    [id, email, name, passwordHash, role, opts.isPremium ? 1 : 0, createdAt],
  );

  const token = signToken({ id, role }, TEST_SECRET);
  return { user: { id, email, name, role, isPremium: Boolean(opts.isPremium) }, token };
}

export function makeJpegBuffer(): Buffer {
  return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
}

export { resetDb };
