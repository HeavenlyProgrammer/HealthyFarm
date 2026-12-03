import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth/middleware.js';
import type { Db, QueryClient } from '../db/database.js';
import { AppError } from '../http/errors.js';
import { validate } from '../http/validate.js';
import type { BodyPart, Label, Level } from '../vision/policy.js';

export interface ReferralDto {
  id: string;
  scanId: string;
  status: 'pending' | 'confirmed' | 'corrected';
  farmer: { name: string; phone: string | null };
  cow: { name: string; breed: string; ageMonths: number };
  aiLevel: Level;
  aiLabel: Label;
  aiConfidence: number;
  lat: number | null;
  lng: number | null;
  locationNote: string | null;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: BodyPart }>;
  review: null | {
    finalLevel: Level;
    finalLabel: Label;
    note: string | null;
    reviewedAt: string;
  };
}

const createReferralSchema = z
  .object({
    consent: z.literal(true, {
      error: 'Persetujuan berbagi foto dan lokasi wajib dicentang.',
    }),
    lat: z.number().min(-90).max(90).nullable().optional(),
    lng: z.number().min(-180).max(180).nullable().optional(),
    locationNote: z.string().trim().max(200, 'Patokan lokasi maksimal 200 karakter.').optional(),
  })
  .refine(
    (data) => {
      const hasLat = typeof data.lat === 'number';
      const hasLng = typeof data.lng === 'number';
      return hasLat === hasLng;
    },
    {
      message: 'Koordinat lintang dan bujur harus diisi bersamaan atau dikosongkan bersamaan.',
    },
  );

const reviewSchema = z.discriminatedUnion('decision', [
  z.object({
    decision: z.literal('confirm'),
  }),
  z.object({
    decision: z.literal('correct'),
    finalLevel: z.enum(['hijau', 'kuning', 'merah']),
    finalLabel: z.enum(['pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas']),
    note: z.string().trim().max(500, 'Catatan maksimal 500 karakter.').optional(),
  }),
]);

async function buildReferralDto(db: QueryClient, referralId: string): Promise<ReferralDto | null> {
  const row = await db.queryOne<{
    id: string;
    scan_id: string;
    status: 'pending' | 'confirmed' | 'corrected';
    lat: number | null;
    lng: number | null;
    location_note: string | null;
    reviewed_at: string | null;
    final_level: Level | null;
    final_label: Label | null;
    vet_note: string | null;
    created_at: string;
    farmer_name: string;
    farmer_phone: string | null;
    cow_name: string;
    cow_breed: string;
    cow_age_months: number;
    ai_level: Level;
    ai_label: Label;
    ai_confidence: number;
  }>(
    `SELECT r.*,
            u.name AS farmer_name, u.phone AS farmer_phone,
            c.name AS cow_name, c.breed AS cow_breed, c.age_months AS cow_age_months,
            s.level AS ai_level, s.label AS ai_label, s.confidence AS ai_confidence
     FROM referrals r
     JOIN users u ON u.id = r.farmer_id
     JOIN scans s ON s.id = r.scan_id
     JOIN cows c ON c.id = s.cow_id
     WHERE r.id = ?`,
    [referralId],
  );

  if (!row) return null;

  const photos = await db.queryAll<{ id: string; body_part: BodyPart }>(
    'SELECT id, body_part FROM scan_photos WHERE scan_id = ? ORDER BY created_at ASC, id ASC',
    [row.scan_id],
  );

  return {
    id: row.id,
    scanId: row.scan_id,
    status: row.status,
    farmer: {
      name: row.farmer_name,
      phone: row.farmer_phone,
    },
    cow: {
      name: row.cow_name,
      breed: row.cow_breed,
      ageMonths: Number(row.cow_age_months),
    },
    aiLevel: row.ai_level,
    aiLabel: row.ai_label,
    aiConfidence: Number(row.ai_confidence),
    lat: row.lat === null ? null : Number(row.lat),
    lng: row.lng === null ? null : Number(row.lng),
    locationNote: row.location_note,
    createdAt: row.created_at,
    photos: photos.map((p) => ({ id: p.id, bodyPart: p.body_part })),
    review:
      row.status !== 'pending' && row.final_level && row.final_label && row.reviewed_at
        ? {
            finalLevel: row.final_level,
            finalLabel: row.final_label,
            note: row.vet_note,
            reviewedAt: row.reviewed_at,
          }
        : null,
  };
}

export function createReferralsRouter(opts: { db: Db; jwtSecret: string }): Router {
  const router = Router();
  const { db, jwtSecret } = opts;

  router.post(
    '/scans/:scanId/referral',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    validate(createReferralSchema),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const scanId = String(req.params.scanId);
        const scan = await db.queryOne<{ id: string; user_id: string; level: Level }>(
          `SELECT id, user_id, level FROM scans WHERE id = ? AND user_id = ? AND status = 'done'`,
          [scanId, req.user!.id],
        );

        if (!scan) {
          next(new AppError(404, 'NOT_FOUND', 'Hasil pemindaian tidak ditemukan.'));
          return;
        }

        if (scan.level !== 'merah') {
          next(
            new AppError(
              400,
              'VALIDATION',
              'Hanya hasil pemindaian berstatus merah yang dapat dirujuk ke dokter hewan.',
            ),
          );
          return;
        }

        const existing = await db.queryOne<{ id: string }>(
          'SELECT id FROM referrals WHERE scan_id = ?',
          [scanId],
        );

        if (existing) {
          next(new AppError(409, 'CONFLICT', 'Pemindaian ini sudah dirujuk ke dokter hewan.'));
          return;
        }

        const body = req.body as z.infer<typeof createReferralSchema>;
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const lat = typeof body.lat === 'number' ? body.lat : null;
        const lng = typeof body.lng === 'number' ? body.lng : null;
        const locationNote =
          body.locationNote && body.locationNote.length > 0 ? body.locationNote : null;

        await db.execute(
          `INSERT INTO referrals (id, scan_id, farmer_id, status, consent, lat, lng, location_note, created_at)
           VALUES (?, ?, ?, 'pending', 1, ?, ?, ?, ?)`,
          [id, scanId, req.user!.id, lat, lng, locationNote, createdAt],
        );

        res.status(201).json({
          referral: {
            id,
            scanId,
            status: 'pending',
            lat,
            lng,
            locationNote,
            createdAt,
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/referrals',
    requireAuth(jwtSecret),
    requireRole('dokter_hewan'),
    async (req, res, next) => {
      try {
        const statusParam = typeof req.query.status === 'string' ? req.query.status : 'pending';
        if (!['pending', 'confirmed', 'corrected'].includes(statusParam)) {
          next(new AppError(400, 'VALIDATION', 'Status filter tidak valid.'));
          return;
        }

        const sql =
          statusParam === 'pending'
            ? 'SELECT id FROM referrals WHERE status = ? ORDER BY created_at ASC'
            : 'SELECT id FROM referrals WHERE status = ? ORDER BY created_at DESC';
        const rows = await db.queryAll<{ id: string }>(sql, [statusParam]);

        const referrals = (
          await Promise.all(rows.map((r) => buildReferralDto(db, r.id)))
        ).filter((r): r is ReferralDto => r !== null);

        res.json({ referrals });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/referrals/:id',
    requireAuth(jwtSecret),
    requireRole('dokter_hewan'),
    async (req, res, next) => {
      try {
        const referral = await buildReferralDto(db, String(req.params.id));
        if (!referral) {
          next(new AppError(404, 'NOT_FOUND', 'Rujukan tidak ditemukan.'));
          return;
        }
        res.json({ referral });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/referrals/:id/review',
    requireAuth(jwtSecret),
    requireRole('dokter_hewan'),
    validate(reviewSchema),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const referralId = String(req.params.id);
        const body = req.body as z.infer<typeof reviewSchema>;

        const updated = await db.transaction(async (tx) => {
          const lockSuffix = tx.dialect === 'postgres' ? ' FOR UPDATE OF r' : '';
          const refRow = await tx.queryOne<{
            id: string;
            scan_id: string;
            status: 'pending' | 'confirmed' | 'corrected';
            ai_level: Level;
            ai_label: Label;
          }>(
            `SELECT r.id, r.scan_id, r.status, s.level AS ai_level, s.label AS ai_label
             FROM referrals r
             JOIN scans s ON s.id = r.scan_id
             WHERE r.id = ?${lockSuffix}`,
            [referralId],
          );

          if (!refRow) {
            throw new AppError(404, 'NOT_FOUND', 'Rujukan tidak ditemukan.');
          }
          if (refRow.status !== 'pending') {
            throw new AppError(409, 'CONFLICT', 'Kasus ini sudah ditinjau dokter lain.');
          }

          const isConfirm = body.decision === 'confirm';
          const finalLevel = isConfirm ? refRow.ai_level : body.finalLevel;
          const finalLabel = isConfirm ? refRow.ai_label : body.finalLabel;
          const note = !isConfirm && body.note ? body.note : null;

          if (!isConfirm && finalLevel === refRow.ai_level && finalLabel === refRow.ai_label) {
            throw new AppError(
              400,
              'VALIDATION',
              'Tingkat dan label sama persis dengan hasil AI. Gunakan Konfirmasi.',
            );
          }

          const newStatus = isConfirm ? 'confirmed' : 'corrected';
          const reviewedAt = new Date().toISOString();

          const updateResult = await tx.execute(
            `UPDATE referrals
             SET status = ?, reviewed_by = ?, reviewed_at = ?, final_level = ?, final_label = ?, vet_note = ?
             WHERE id = ? AND status = 'pending'`,
            [newStatus, req.user!.id, reviewedAt, finalLevel, finalLabel, note, referralId],
          );

          if (updateResult.changes === 0) {
            throw new AppError(409, 'CONFLICT', 'Kasus ini sudah ditinjau dokter lain.');
          }

          await tx.execute(
            `INSERT INTO labeled_samples
             (id, referral_id, scan_id, vet_id, ai_level, ai_label, final_level, final_label, corrected, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              crypto.randomUUID(),
              referralId,
              refRow.scan_id,
              req.user!.id,
              refRow.ai_level,
              refRow.ai_label,
              finalLevel,
              finalLabel,
              isConfirm ? 0 : 1,
              reviewedAt,
            ],
          );

          return (await buildReferralDto(tx, referralId))!;
        });

        res.json({ referral: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
