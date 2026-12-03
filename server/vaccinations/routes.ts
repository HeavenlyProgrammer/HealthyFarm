import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth/middleware.ts';
import { findOwnedCow } from '../cows/routes.ts';
import { jakartaDateString, type Db } from '../db/database.ts';
import { AppError } from '../http/errors.ts';
import { validate } from '../http/validate.ts';

export interface VaccinationDto {
  id: string;
  cowId: string;
  cowName: string;
  vaccineName: string;
  dueDate: string;
  doneAt: string | null;
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function diffDays(dueDateStr: string, todayStr: string): number {
  const [dy, dm, dd] = dueDateStr.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const dueMs = Date.UTC(dy, dm - 1, dd);
  const todayMs = Date.UTC(ty, tm - 1, td);
  return Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
}

const createVaccinationSchema = z.object({
  vaccineName: z
    .string()
    .trim()
    .min(1, 'Nama vaksin wajib diisi.')
    .max(80, 'Nama vaksin maksimal 80 karakter.'),
  dueDate: z.string().refine(isValidCalendarDate, {
    message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).',
  }),
});

export function createVaccinationsRouter(opts: { db: Db; jwtSecret: string }): Router {
  const router = Router();
  const { db, jwtSecret } = opts;
  const authFarmer = [requireAuth(jwtSecret), requireRole('peternak')];

  router.post(
    '/cows/:cowId/vaccinations',
    ...authFarmer,
    validate(createVaccinationSchema),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const cowId = String(req.params.cowId);
        const cow = await findOwnedCow(db, cowId, req.user!.id);
        if (!cow) {
          next(new AppError(404, 'NOT_FOUND', 'Data sapi tidak ditemukan.'));
          return;
        }

        const { vaccineName, dueDate } = req.body as z.infer<typeof createVaccinationSchema>;
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();

        await db.execute(
          `INSERT INTO vaccinations (id, cow_id, vaccine_name, due_date, done_at, created_at)
           VALUES (?, ?, ?, ?, NULL, ?)`,
          [id, cowId, vaccineName, dueDate, createdAt],
        );

        res.status(201).json({
          vaccination: {
            id,
            cowId,
            cowName: cow.name,
            vaccineName,
            dueDate,
            doneAt: null,
          } satisfies VaccinationDto,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/cows/:cowId/vaccinations',
    ...authFarmer,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const cowId = String(req.params.cowId);
        const cow = await findOwnedCow(db, cowId, req.user!.id);
        if (!cow) {
          next(new AppError(404, 'NOT_FOUND', 'Data sapi tidak ditemukan.'));
          return;
        }

        const rows = await db.queryAll<{
          id: string;
          cow_id: string;
          cow_name: string;
          vaccine_name: string;
          due_date: string;
          done_at: string | null;
        }>(
          `SELECT v.id, v.cow_id, c.name AS cow_name, v.vaccine_name, v.due_date, v.done_at
           FROM vaccinations v
           JOIN cows c ON c.id = v.cow_id
           WHERE v.cow_id = ?
           ORDER BY v.due_date ASC`,
          [cowId],
        );

        res.json({
          vaccinations: rows.map((r) => ({
            id: r.id,
            cowId: r.cow_id,
            cowName: r.cow_name,
            vaccineName: r.vaccine_name,
            dueDate: r.due_date,
            doneAt: r.done_at,
          })),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/vaccinations/:id/done',
    ...authFarmer,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const vacId = String(req.params.id);
        const row = await db.queryOne<{
          id: string;
          cow_id: string;
          cow_name: string;
          vaccine_name: string;
          due_date: string;
          done_at: string | null;
        }>(
          `SELECT v.id, v.cow_id, c.name AS cow_name, v.vaccine_name, v.due_date, v.done_at
           FROM vaccinations v
           JOIN cows c ON c.id = v.cow_id
           WHERE v.id = ? AND c.owner_id = ?`,
          [vacId, req.user!.id],
        );

        if (!row) {
          next(new AppError(404, 'NOT_FOUND', 'Jadwal vaksin tidak ditemukan.'));
          return;
        }

        const doneAt = jakartaDateString();
        await db.execute('UPDATE vaccinations SET done_at = ? WHERE id = ?', [doneAt, vacId]);

        res.json({
          vaccination: {
            id: row.id,
            cowId: row.cow_id,
            cowName: row.cow_name,
            vaccineName: row.vaccine_name,
            dueDate: row.due_date,
            doneAt,
          } satisfies VaccinationDto,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/reminders', ...authFarmer, async (req: AuthenticatedRequest, res, next) => {
    try {
      const todayStr = jakartaDateString();
      const rows = await db.queryAll<{
        id: string;
        cow_id: string;
        cow_name: string;
        vaccine_name: string;
        due_date: string;
        done_at: string | null;
      }>(
        `SELECT v.id, v.cow_id, c.name AS cow_name, v.vaccine_name, v.due_date, v.done_at
         FROM vaccinations v
         JOIN cows c ON c.id = v.cow_id
         WHERE c.owner_id = ? AND v.done_at IS NULL
         ORDER BY v.due_date ASC`,
        [req.user!.id],
      );

      const reminders = rows
        .map((r) => ({
          id: r.id,
          cowId: r.cow_id,
          cowName: r.cow_name,
          vaccineName: r.vaccine_name,
          dueDate: r.due_date,
          doneAt: r.done_at,
          daysUntilDue: diffDays(r.due_date, todayStr),
        }))
        .filter((r) => r.daysUntilDue <= 7)
        .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

      res.json({ reminders });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
