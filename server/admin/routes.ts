import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/middleware.js';
import type { Db } from '../db/database.js';
import type { Label, Level } from '../vision/policy.js';

export function createAdminRouter(opts: { db: Db; jwtSecret: string }): Router {
  const router = Router();
  const { db, jwtSecret } = opts;

  router.use(requireAuth(jwtSecret), requireRole('admin'));

  router.get('/summary', async (_req, res, next) => {
    try {
      const byLevel: Record<Level, number> = {
        hijau: 0,
        kuning: 0,
        merah: 0,
      };

      const levelRows = await db.queryAll<{ level: Level; cnt: number | string }>(
        `SELECT level, COUNT(*) AS cnt
         FROM scans
         WHERE status = 'done' AND level IS NOT NULL
         GROUP BY level`,
      );

      let totalScans = 0;
      for (const r of levelRows) {
        byLevel[r.level] = Number(r.cnt);
        totalScans += Number(r.cnt);
      }

      const byLabel: Record<Label, number> = {
        pmk: 0,
        lsd: 0,
        mastitis: 0,
        normal: 0,
        tidak_jelas: 0,
      };

      const labelRows = await db.queryAll<{ label: Label; cnt: number | string }>(
        `SELECT label, COUNT(*) AS cnt
         FROM scans
         WHERE status = 'done' AND label IS NOT NULL
         GROUP BY label`,
      );

      for (const r of labelRows) {
        byLabel[r.label] = Number(r.cnt);
      }

      const referrals = {
        pending: 0,
        confirmed: 0,
        corrected: 0,
      };

      const refRows = await db.queryAll<{
        status: 'pending' | 'confirmed' | 'corrected';
        cnt: number | string;
      }>('SELECT status, COUNT(*) AS cnt FROM referrals GROUP BY status');

      for (const r of refRows) {
        referrals[r.status] = Number(r.cnt);
      }

      const sampleRow = await db.queryOne<{ cnt: number | string }>(
        'SELECT COUNT(*) AS cnt FROM labeled_samples',
      );

      res.json({
        summary: {
          totalScans,
          byLevel,
          byLabel,
          referrals,
          labeledSamples: Number(sampleRow?.cnt ?? 0),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/map', async (_req, res, next) => {
    try {
      const rows = await db.queryAll<{
        lat: number;
        lng: number;
        status: 'pending' | 'confirmed' | 'corrected';
        final_level: Level | null;
        final_label: Label | null;
        ai_level: Level;
        ai_label: Label;
        created_at: string;
      }>(
        `SELECT r.lat, r.lng, r.status, r.final_level, r.final_label,
                s.level AS ai_level, s.label AS ai_label, r.created_at
         FROM referrals r
         JOIN scans s ON s.id = r.scan_id
         WHERE r.lat IS NOT NULL AND r.lng IS NOT NULL
         ORDER BY r.created_at DESC`,
      );

      const points = rows.map((r) => ({
        lat: Math.round(Number(r.lat) * 100) / 100,
        lng: Math.round(Number(r.lng) * 100) / 100,
        level: r.final_level ?? r.ai_level,
        label: r.final_label ?? r.ai_label,
        status: r.status,
        createdAt: r.created_at,
      }));

      res.json({ points });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
