import { Router } from 'express';
import { Container } from '../../container';
import { DomainError } from '../../domain/types';
import { toPublicUser } from '../../infrastructure/repositories/UserRepository';
import { authenticate, AuthedRequest } from '../middleware/auth';
import { h } from '../middleware/errors';
import { loginSchema, registerSchema } from '../schemas';

export function authRoutes(c: Container): Router {
  const r = Router();

  r.post('/register', h((req, res) => res.status(201).json(c.auth.register(registerSchema.parse(req.body)))));

  r.post(
    '/login',
    h((req, res) => {
      const { email, password } = loginSchema.parse(req.body);
      res.json(c.auth.login(email, password));
    }),
  );

  r.get(
    '/me',
    authenticate(c.auth),
    h<AuthedRequest>((req, res) => {
      const user = c.repos.users.findById(req.auth!.userId);
      if (!user) throw new DomainError('Користувача не знайдено', 404);
      res.json(toPublicUser(user));
    }),
  );

  return r;
}
