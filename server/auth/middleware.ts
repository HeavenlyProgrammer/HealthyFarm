import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../http/errors.js';
import { verifyToken, type UserRole } from './token.js';

export const SESSION_COOKIE_NAME = 'sl_session';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
  };
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const val = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function isSameOriginMutationAllowed(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'SmartLivestock') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(jwtSecret: string): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    let token: string | null = null;
    let usingCookie = false;

    if (header && header.startsWith('Bearer ')) {
      token = header.slice('Bearer '.length).trim() || null;
    } else {
      token = readCookie(req, SESSION_COOKIE_NAME);
      usingCookie = Boolean(token);
    }

    if (!token) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
      return;
    }

    if (usingCookie && !isSameOriginMutationAllowed(req)) {
      next(new AppError(403, 'FORBIDDEN', 'Permintaan lintas origin tidak diizinkan.'));
      return;
    }

    try {
      req.user = verifyToken(token, jwtSecret);
      next();
    } catch {
      next(new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid atau telah berakhir.'));
    }
  };
}

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini.'));
      return;
    }
    next();
  };
}
