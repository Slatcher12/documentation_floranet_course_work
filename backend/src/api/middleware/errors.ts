import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { DomainError } from '../../domain/types';

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'NOT_FOUND', message: 'Ресурс не знайдено' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: first ? `${first.path.join('.') || 'поле'}: ${first.message}` : 'Некоректні дані',
      issues: err.issues,
    });
  }
  if (err instanceof DomainError) return res.status(err.status).json({ error: err.code, message: err.message });
  if (err instanceof Error && /UNIQUE constraint failed/.test(err.message))
    return res.status(409).json({ error: 'CONFLICT', message: 'Запис з таким значенням уже існує' });
  console.error(err);
  res.status(500).json({ error: 'INTERNAL', message: 'Внутрішня помилка сервера' });
}

/** Обгортка для async/sync-обробників, щоб помилки потрапляли в errorHandler. */
export const h =
  <T extends Request>(fn: (req: T, res: Response) => unknown) =>
  (req: Request, res: Response, next: NextFunction) => {
    try {
      Promise.resolve(fn(req as T, res)).catch(next);
    } catch (e) {
      next(e);
    }
  };
