import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../../application/AuthService';
import { DomainError, Role } from '../../domain/types';

export interface AuthedRequest extends Request {
  auth?: { userId: number; role: Role };
}

export function authenticate(auth: AuthService, required = true) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      if (required) return next(new DomainError('Потрібна авторизація', 401));
      return next();
    }
    try {
      const payload = auth.verify(header.slice(7));
      req.auth = { userId: payload.sub, role: payload.role };
      next();
    } catch (e) {
      next(e);
    }
  };
}

export function requireRole(role: Role) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (req.auth?.role !== role) return next(new DomainError('Недостатньо прав', 403));
    next();
  };
}
