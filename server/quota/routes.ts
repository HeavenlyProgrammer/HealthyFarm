import { Router } from 'express';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth/middleware.ts';
import { toUserDto, type UserRow } from '../auth/routes.ts';
import type { Db } from '../db/database.ts';
import { getQuota } from './service.ts';

export function createQuotaRouter(opts: {
  db: Db;
  jwtSecret: string;
  freeScansPerMonth: number;
}): Router {
  const router = Router();
  const { db, jwtSecret, freeScansPerMonth } = opts;

  router.get(
    '/quota',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const quota = await getQuota(db, req.user!.id, freeScansPerMonth);
        res.json({ quota });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/subscription/activate',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await db.execute('UPDATE users SET is_premium = 1 WHERE id = ?', [req.user!.id]);
        const userRow = (await db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [
          req.user!.id,
        ]))!;
        res.json({ user: toUserDto(userRow) });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/subscription/cancel',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await db.execute('UPDATE users SET is_premium = 0 WHERE id = ?', [req.user!.id]);
        const userRow = (await db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [
          req.user!.id,
        ]))!;
        res.json({ user: toUserDto(userRow) });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
