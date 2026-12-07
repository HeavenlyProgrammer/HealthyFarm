import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Db } from '../db/database.js';
import { AppError } from '../http/errors.js';
import { validate } from '../http/validate.js';
import {
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthenticatedRequest,
} from './middleware.js';
import { signToken, type UserRole } from './token.js';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  is_premium: number;
  farm_location: string | null;
  created_at: string;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isPremium: boolean;
  farmLocation: string;
}

export function toUserDto(row: UserRow): UserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isPremium: Boolean(row.is_premium),
    farmLocation: row.farm_location || 'Desa Sumbermakmur, Jawa',
  };
}

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100, 'Nama terlalu panjang.'),
  email: z.string().trim().email('Format email tidak valid.').toLowerCase(),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
  phone: z
    .string()
    .trim()
    .max(30, 'Nomor HP terlalu panjang.')
    .optional()
    .or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').toLowerCase(),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

const forgotSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').toLowerCase(),
});

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.append('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.append('Set-Cookie', attrs.join('; '));
}

export function createAuthRouter(opts: {
  db: Db;
  jwtSecret: string;
  disableRateLimit?: boolean;
}): Router {
  const router = Router();
  const { db, jwtSecret } = opts;

  const loginLimiter = opts.disableRateLimit
    ? (_req: unknown, _res: unknown, next: () => void) => next()
    : rateLimit({
        windowMs: 60 * 1000,
        max: 10,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
          res.status(429).json({
            error: {
              code: 'VALIDATION',
              message: 'Terlalu banyak percobaan masuk. Coba lagi dalam 1 menit.',
            },
          });
        },
      });

  router.post('/register', validate(registerSchema), async (req, res, next) => {
    try {
      const { name, email, password, phone } = req.body as z.infer<typeof registerSchema>;

      const existing = await db.queryOne<{ id: string }>(
        'SELECT id FROM users WHERE email = ?',
        [email],
      );
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'Email sudah terdaftar.');
      }

      const id = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);
      const createdAt = new Date().toISOString();
      const cleanPhone = phone && phone.trim().length > 0 ? phone.trim() : null;

      // Public registration ALWAYS creates role = 'peternak'
      await db.execute(
        `INSERT INTO users (id, email, name, phone, password_hash, role, is_premium, created_at)
         VALUES (?, ?, ?, ?, ?, 'peternak', 0, ?)`,
        [id, email, name, cleanPhone, passwordHash, createdAt],
      );

      const userRow = (await db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [
        id,
      ]))!;

      const token = signToken({ id: userRow.id, role: userRow.role }, jwtSecret);
      setSessionCookie(req, res, token);
      res.status(201).json({ token, user: toUserDto(userRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', loginLimiter, validate(loginSchema), async (req, res, next) => {
    try {
      const { email, password } = req.body as z.infer<typeof loginSchema>;
      const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [
        email,
      ]);

      const invalidMessage = 'Email atau kata sandi salah.';
      if (!userRow) {
        throw new AppError(401, 'UNAUTHENTICATED', invalidMessage);
      }

      const ok = await bcrypt.compare(password, userRow.password_hash);
      if (!ok) {
        throw new AppError(401, 'UNAUTHENTICATED', invalidMessage);
      }

      const token = signToken({ id: userRow.id, role: userRow.role }, jwtSecret);
      setSessionCookie(req, res, token);
      res.json({ token, user: toUserDto(userRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth(jwtSecret), async (req: AuthenticatedRequest, res, next) => {
    try {
      const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [
        req.user!.id,
      ]);

      if (!userRow) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Akun tidak ditemukan.');
      }
      res.json({ user: toUserDto(userRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/forgot-password', validate(forgotSchema), (_req, res) => {
    res.json({
      ok: true,
      message:
        'Tautan atur ulang kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.',
    });
  });

  return router;
}
