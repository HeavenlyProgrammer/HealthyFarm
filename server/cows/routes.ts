import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth/middleware.js';
import type { Db } from '../db/database.js';
import { AppError } from '../http/errors.js';
import { validate } from '../http/validate.js';

export interface CowRow {
  id: string;
  owner_id: string;
  name: string;
  breed: string;
  age_months: number;
  photo_url: string | null;
  created_at: string;
}

export interface CowDto {
  id: string;
  name: string;
  breed: string;
  ageMonths: number;
  photoUrl: string | null;
  createdAt: string;
  latestLevel?: 'hijau' | 'kuning' | 'merah' | null;
  latestLabel?: string | null;
}

export function toCowDto(
  row: CowRow & { latest_level?: string | null; latest_label?: string | null },
): CowDto {
  return {
    id: row.id,
    name: row.name,
    breed: row.breed,
    ageMonths: Number(row.age_months),
    photoUrl: row.photo_url,
    createdAt: row.created_at,
    latestLevel: (row.latest_level as CowDto['latestLevel']) ?? null,
    latestLabel: row.latest_label ?? null,
  };
}

export async function findOwnedCow(
  db: Db,
  cowId: string,
  ownerId: string,
): Promise<CowRow | null> {
  const row = await db.queryOne<CowRow>(
    'SELECT * FROM cows WHERE id = ? AND owner_id = ?',
    [cowId, ownerId],
  );
  return row ?? null;
}

const createCowSchema = z.object({
  name: z.string().trim().min(1, 'Nama sapi wajib diisi.').max(60, 'Nama maksimal 60 karakter.'),
  breed: z.string().trim().min(1, 'Jenis/ras sapi wajib diisi.').max(60, 'Ras maksimal 60 karakter.'),
  ageMonths: z
    .number({ error: 'Umur harus berupa angka.' })
    .int('Umur harus bilangan bulat.')
    .min(0, 'Umur tidak boleh negatif.')
    .max(600, 'Umur maksimal 600 bulan.'),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'URL foto harus berupa tautan http atau https yang valid.')
    .optional(),
});

export function createCowsRouter(opts: { db: Db; jwtSecret: string }): Router {
  const router = Router();
  const { db, jwtSecret } = opts;

  router.use(requireAuth(jwtSecret), requireRole('peternak'));

  router.post('/', validate(createCowSchema), async (req: AuthenticatedRequest, res, next) => {
    try {
      const { name, breed, ageMonths, photoUrl } = req.body as z.infer<typeof createCowSchema>;
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      await db.execute(
        `INSERT INTO cows (id, owner_id, name, breed, age_months, photo_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, req.user!.id, name, breed, ageMonths, photoUrl || null, createdAt],
      );

      const row = (await db.queryOne<CowRow>('SELECT * FROM cows WHERE id = ?', [id]))!;
      res.status(201).json({ cow: toCowDto(row) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req: AuthenticatedRequest, res, next) => {
    try {
      const rows = await db.queryAll<
        CowRow & { latest_level: string | null; latest_label: string | null }
      >(
        `SELECT c.*,
                (SELECT s.level FROM scans s WHERE s.cow_id = c.id AND s.status = 'done' ORDER BY s.created_at DESC LIMIT 1) AS latest_level,
                (SELECT s.label FROM scans s WHERE s.cow_id = c.id AND s.status = 'done' ORDER BY s.created_at DESC LIMIT 1) AS latest_label
         FROM cows c
         WHERE c.owner_id = ?
         ORDER BY c.created_at DESC`,
        [req.user!.id],
      );

      res.json({ cows: rows.map(toCowDto) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const cow = await findOwnedCow(db, String(req.params.id), req.user!.id);
      if (!cow) {
        next(new AppError(404, 'NOT_FOUND', 'Data sapi tidak ditemukan.'));
        return;
      }
      const latest = await db.queryOne<{ level: string; label: string }>(
        `SELECT level, label FROM scans WHERE cow_id = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1`,
        [cow.id],
      );

      res.json({
        cow: toCowDto({
          ...cow,
          latest_level: latest?.level ?? null,
          latest_label: latest?.label ?? null,
        }),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
