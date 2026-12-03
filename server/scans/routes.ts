import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth/middleware.js';
import { findOwnedCow } from '../cows/routes.js';
import type { Db, QueryClient } from '../db/database.js';
import { AppError } from '../http/errors.js';
import { finalizeScan, releaseScan, reserveScan } from '../quota/service.js';
import { VisionError, type Classifier } from '../vision/classifier.js';
import {
  aggregate,
  applyPolicy,
  DISCLAIMER,
  type BodyPart,
  type Label,
  type Level,
} from '../vision/policy.js';
import { detectImageMime, type AllowedImageMime, type PhotoStore } from './photoStore.js';

export interface ScanDto {
  id: string;
  cowId: string;
  cowName: string;
  cowBreed: string;
  level: Level;
  label: Label;
  confidence: number;
  advice: string;
  disclaimer: string;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: BodyPart }>;
  referral: null | {
    id: string;
    status: 'pending' | 'confirmed' | 'corrected';
    finalLevel: Level | null;
    finalLabel: Label | null;
    note: string | null;
  };
}

interface ScanRow {
  id: string;
  user_id: string;
  cow_id: string;
  cow_name: string;
  cow_breed: string;
  status: string;
  level: Level;
  label: Label;
  confidence: number;
  advice: string;
  created_at: string;
}

export async function buildScanDto(db: QueryClient, scanId: string): Promise<ScanDto | null> {
  const row = await db.queryOne<ScanRow>(
    `SELECT s.*, c.name AS cow_name, c.breed AS cow_breed
     FROM scans s
     JOIN cows c ON c.id = s.cow_id
     WHERE s.id = ? AND s.status = 'done'`,
    [scanId],
  );

  if (!row) return null;

  const photos = await db.queryAll<{ id: string; body_part: BodyPart }>(
    'SELECT id, body_part FROM scan_photos WHERE scan_id = ? ORDER BY created_at ASC, id ASC',
    [scanId],
  );

  const referral = await db.queryOne<{
    id: string;
    status: 'pending' | 'confirmed' | 'corrected';
    final_level: Level | null;
    final_label: Label | null;
    vet_note: string | null;
  }>(
    `SELECT id, status, final_level, final_label, vet_note
     FROM referrals
     WHERE scan_id = ?`,
    [scanId],
  );

  return {
    id: row.id,
    cowId: row.cow_id,
    cowName: row.cow_name,
    cowBreed: row.cow_breed,
    level: row.level,
    label: row.label,
    confidence: Number(row.confidence),
    advice: row.advice,
    disclaimer: DISCLAIMER,
    createdAt: row.created_at,
    photos: photos.map((p) => ({ id: p.id, bodyPart: p.body_part })),
    referral: referral
      ? {
          id: referral.id,
          status: referral.status,
          finalLevel: referral.final_level,
          finalLabel: referral.final_label,
          note: referral.vet_note,
        }
      : null,
  };
}

const VALID_BODY_PARTS = new Set<BodyPart>(['kulit', 'mulut', 'kuku', 'ambing']);

export function createScansRouter(opts: {
  db: Db;
  jwtSecret: string;
  classifier: Classifier;
  photoStore: PhotoStore;
  freeScansPerMonth: number;
}): Router {
  const router = Router();
  const { db, jwtSecret, classifier, photoStore, freeScansPerMonth } = opts;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 4,
    },
  });

  router.post(
    '/scans',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    upload.array('photos', 4),
    async (req: AuthenticatedRequest, res, next) => {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const cowId = typeof req.body?.cowId === 'string' ? req.body.cowId.trim() : '';

      const rawBodyParts = req.body?.bodyParts;
      const bodyPartsList: string[] = Array.isArray(rawBodyParts)
        ? rawBodyParts.map(String)
        : typeof rawBodyParts === 'string'
          ? [rawBodyParts]
          : [];

      if (!cowId) {
        next(new AppError(400, 'VALIDATION', 'Pilih sapi terlebih dahulu.'));
        return;
      }
      if (files.length < 1 || files.length > 4) {
        next(new AppError(400, 'VALIDATION', 'Unggah antara 1 sampai 4 foto.'));
        return;
      }
      if (bodyPartsList.length !== files.length) {
        next(
          new AppError(
            400,
            'VALIDATION',
            'Jumlah label bagian tubuh harus sama dengan jumlah foto.',
          ),
        );
        return;
      }

      const validatedBodyParts: BodyPart[] = [];
      for (const bp of bodyPartsList) {
        if (!VALID_BODY_PARTS.has(bp as BodyPart)) {
          next(
            new AppError(
              400,
              'VALIDATION',
              'Bagian tubuh harus salah satu dari: kulit, mulut, kuku, ambing.',
            ),
          );
          return;
        }
        validatedBodyParts.push(bp as BodyPart);
      }

      const detectedMimes: AllowedImageMime[] = [];
      for (const file of files) {
        const mime = detectImageMime(file.buffer);
        if (!mime) {
          next(
            new AppError(
              400,
              'VALIDATION',
              'Format foto tidak didukung. Gunakan berkas JPEG, PNG, atau WebP asli.',
            ),
          );
          return;
        }
        detectedMimes.push(mime);
      }

      try {
        const cow = await findOwnedCow(db, cowId, req.user!.id);
        if (!cow) {
          next(new AppError(404, 'NOT_FOUND', 'Data sapi tidak ditemukan.'));
          return;
        }

        const scanId = await reserveScan(db, {
          userId: req.user!.id,
          cowId,
          freeScansPerMonth,
        });

        const savedKeys: string[] = [];
        try {
          const rawResults = await Promise.all(
            files.map((file, idx) =>
              classifier.classify({
                image: file.buffer,
                mime: detectedMimes[idx],
                bodyPart: validatedBodyParts[idx],
              }),
            ),
          );

          const policyResults = rawResults.map(applyPolicy);
          const aggregated = aggregate(policyResults);

          const savedPhotos: Array<{ bodyPart: BodyPart; fileKey: string; mime: string }> = [];
          for (let i = 0; i < files.length; i++) {
            const fileKey = await photoStore.save(files[i].buffer, detectedMimes[i]);
            savedKeys.push(fileKey);
            savedPhotos.push({
              bodyPart: validatedBodyParts[i],
              fileKey,
              mime: detectedMimes[i],
            });
          }

          await finalizeScan(db, scanId, aggregated, savedPhotos);
          const dto = await buildScanDto(db, scanId);
          res.status(201).json({ scan: dto });
        } catch (err) {
          await Promise.allSettled(savedKeys.map((k) => photoStore.remove(k)));
          await releaseScan(db, scanId);

          if (err instanceof VisionError) {
            next(
              new AppError(
                502,
                'VISION_FAILED',
                'Analisis gagal, coba lagi. Kuota Anda tidak terpakai.',
              ),
            );
            return;
          }
          next(err);
        }
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/scans',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const cowId = typeof req.query.cowId === 'string' ? req.query.cowId.trim() : '';

        const rows = cowId
          ? await db.queryAll<{ id: string }>(
              `SELECT id FROM scans
               WHERE user_id = ? AND cow_id = ? AND status = 'done'
               ORDER BY created_at DESC`,
              [req.user!.id, cowId],
            )
          : await db.queryAll<{ id: string }>(
              `SELECT id FROM scans
               WHERE user_id = ? AND status = 'done'
               ORDER BY created_at DESC`,
              [req.user!.id],
            );

        const scans = (
          await Promise.all(rows.map((r) => buildScanDto(db, r.id)))
        ).filter((s): s is ScanDto => s !== null);

        res.json({ scans });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/scans/:id',
    requireAuth(jwtSecret),
    requireRole('peternak'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const scanId = String(req.params.id);
        const ownerCheck = await db.queryOne<{ id: string }>(
          `SELECT id FROM scans WHERE id = ? AND user_id = ? AND status = 'done'`,
          [scanId, req.user!.id],
        );

        if (!ownerCheck) {
          next(new AppError(404, 'NOT_FOUND', 'Hasil pemindaian tidak ditemukan.'));
          return;
        }

        const scan = await buildScanDto(db, scanId);
        if (!scan) {
          next(new AppError(404, 'NOT_FOUND', 'Hasil pemindaian tidak ditemukan.'));
          return;
        }
        res.json({ scan });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/photos/:id',
    requireAuth(jwtSecret),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (req.user!.role === 'admin') {
          throw new AppError(403, 'FORBIDDEN', 'Admin tidak memiliki akses ke foto.');
        }

        const photoId = String(req.params.id);
        const row = await db.queryOne<{
          file_key: string;
          mime: string;
          scan_owner_id: string;
          referral_id: string | null;
        }>(
          `SELECT p.file_key, p.mime, s.user_id AS scan_owner_id, r.id AS referral_id
           FROM scan_photos p
           JOIN scans s ON s.id = p.scan_id
           LEFT JOIN referrals r ON r.scan_id = s.id
           WHERE p.id = ?`,
          [photoId],
        );

        if (!row) {
          throw new AppError(404, 'NOT_FOUND', 'Foto tidak ditemukan.');
        }

        if (req.user!.role === 'peternak' && row.scan_owner_id !== req.user!.id) {
          throw new AppError(404, 'NOT_FOUND', 'Foto tidak ditemukan.');
        }

        if (req.user!.role === 'dokter_hewan' && !row.referral_id) {
          throw new AppError(404, 'NOT_FOUND', 'Foto tidak ditemukan.');
        }

        const buf = await photoStore.get(row.file_key);
        res.setHeader('Content-Type', row.mime);
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.send(buf);
      } catch (err) {
        if (err instanceof AppError) {
          next(err);
          return;
        }
        next(new AppError(404, 'NOT_FOUND', 'Foto tidak ditemukan.'));
      }
    },
  );

  return router;
}
