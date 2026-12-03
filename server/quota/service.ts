import crypto from 'node:crypto';
import { jakartaMonthBounds, type Db } from '../db/database.js';
import { AppError } from '../http/errors.js';
import type { BodyPart, PolicyResult } from '../vision/policy.js';

export interface QuotaDto {
  used: number;
  limit: number | null;
  isPremium: boolean;
  resetsAt: string;
}

export async function getQuota(
  db: Db,
  userId: string,
  freeScansPerMonth = 3,
  now: Date = new Date(),
): Promise<QuotaDto> {
  const user = await db.queryOne<{ is_premium: number }>(
    'SELECT is_premium FROM users WHERE id = ?',
    [userId],
  );

  const isPremium = Boolean(user?.is_premium);
  const { monthStartIso, nextMonthStartIso } = jakartaMonthBounds(now);
  const stalePendingCutoffIso = new Date(now.getTime() - 2 * 60 * 1000).toISOString();

  const row = await db.queryOne<{ cnt: number | string }>(
    `SELECT COUNT(*) AS cnt
     FROM scans
     WHERE user_id = ?
       AND created_at >= ?
       AND created_at < ?
       AND (status = 'done' OR (status = 'pending' AND created_at > ?))`,
    [userId, monthStartIso, nextMonthStartIso, stalePendingCutoffIso],
  );

  return {
    used: Number(row?.cnt ?? 0),
    limit: isPremium ? null : freeScansPerMonth,
    isPremium,
    resetsAt: nextMonthStartIso,
  };
}

export async function reserveScan(
  db: Db,
  opts: {
    userId: string;
    cowId: string;
    freeScansPerMonth?: number;
    now?: Date;
  },
): Promise<string> {
  const freeLimit = opts.freeScansPerMonth ?? 3;
  const now = opts.now ?? new Date();
  const { monthStartIso, nextMonthStartIso } = jakartaMonthBounds(now);
  const stalePendingCutoffIso = new Date(now.getTime() - 2 * 60 * 1000).toISOString();

  return db.transaction(async (tx) => {
    const lockSuffix = tx.dialect === 'postgres' ? ' FOR UPDATE' : '';
    const user = await tx.queryOne<{ is_premium: number }>(
      `SELECT is_premium FROM users WHERE id = ?${lockSuffix}`,
      [opts.userId],
    );

    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Akun tidak ditemukan.');
    }

    const isPremium = Boolean(user.is_premium);
    if (!isPremium) {
      const row = await tx.queryOne<{ cnt: number | string }>(
        `SELECT COUNT(*) AS cnt
         FROM scans
         WHERE user_id = ?
           AND created_at >= ?
           AND created_at < ?
           AND (status = 'done' OR (status = 'pending' AND created_at > ?))`,
        [opts.userId, monthStartIso, nextMonthStartIso, stalePendingCutoffIso],
      );

      if (Number(row?.cnt ?? 0) >= freeLimit) {
        throw new AppError(
          403,
          'QUOTA_EXCEEDED',
          `Kuota gratis bulan ini habis (${freeLimit} pemindaian). Aktifkan status Premium untuk melanjutkan.`,
        );
      }
    }

    const scanId = crypto.randomUUID();
    await tx.execute(
      `INSERT INTO scans (id, user_id, cow_id, status, created_at)
       VALUES (?, ?, ?, 'pending', ?)`,
      [scanId, opts.userId, opts.cowId, now.toISOString()],
    );

    return scanId;
  });
}

export async function finalizeScan(
  db: Db,
  scanId: string,
  result: PolicyResult,
  photos: Array<{ bodyPart: BodyPart; fileKey: string; mime: string }>,
): Promise<void> {
  const nowIso = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.execute(
      `UPDATE scans
       SET status = 'done', level = ?, label = ?, confidence = ?, advice = ?
       WHERE id = ?`,
      [result.level, result.label, result.confidence, result.advice, scanId],
    );

    for (const p of photos) {
      await tx.execute(
        `INSERT INTO scan_photos (id, scan_id, body_part, file_key, mime, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [crypto.randomUUID(), scanId, p.bodyPart, p.fileKey, p.mime, nowIso],
      );
    }
  });
}

export async function releaseScan(db: Db, scanId: string): Promise<void> {
  await db.execute('DELETE FROM scans WHERE id = ? AND status = ?', [scanId, 'pending']);
}
