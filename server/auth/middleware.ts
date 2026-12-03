import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../http/errors.js';
import { verifyToken, type UserRole } from './token.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
  };
}

export function requireAuth(jwtSecret: string): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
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
