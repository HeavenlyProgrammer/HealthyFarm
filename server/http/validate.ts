import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from './errors.ts';

export function validate<T>(
  schema: ZodType<T>,
  source: 'body' | 'query' | 'params' = 'body',
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const msg = firstIssue?.message || 'Data masukan tidak valid.';
      next(new AppError(400, 'VALIDATION', msg));
      return;
    }
    (req as unknown as Record<string, unknown>)[source] = parsed.data;
    next();
  };
}
