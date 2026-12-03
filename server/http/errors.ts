import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';

export type ErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'QUOTA_EXCEEDED'
  | 'VISION_FAILED'
  | 'INTERNAL';

export class AppError extends Error {
  status: number;
  code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    let message = 'Berkas foto tidak valid.';
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Ukuran foto maksimal 5 MB per berkas.';
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Maksimal 4 foto per pemindaian.';
    }
    res.status(400).json({
      error: { code: 'VALIDATION', message },
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: { code: 'VALIDATION', message: 'Format JSON tidak valid.' },
    });
    return;
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: { code: 'INTERNAL', message: 'Terjadi kesalahan pada server.' },
  });
}
