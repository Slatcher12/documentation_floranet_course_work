import { Router } from 'express';
import { Container } from '../../container';
import { LoyaltyCardFactory, GOLD_UPGRADE_THRESHOLD } from '../../domain/loyalty/LoyaltyCard';
import { stateOf } from '../../domain/order/states/OrderState';
import { toPublicUser } from '../../infrastructure/repositories/UserRepository';
import { authenticate, AuthedRequest } from '../middleware/auth';
import { h } from '../middleware/errors';
import { checkoutSchema, idParam, profileSchema, quoteSchema } from '../schemas';

/** Особистий кабінет клієнта: профіль, картка, сповіщення та замовлення. */
export function meRoutes(c: Container): Router {
  const r = Router();
  r.use(authenticate(c.auth));

  r.get(
    '/me',
    h<AuthedRequest>((req, res) => {
      const user = c.repos.users.findById(req.auth!.userId)!;
      const card = LoyaltyCardFactory.create(user.cardType);
      res.json({
        user: toPublicUser(user),
        card: {
          type: card.type,
          title: card.title,
          perks: card.perks,
          goldProgress: user.cardType === 'bonus' ? Math.min(1, user.totalSpent / GOLD_UPGRADE_THRESHOLD) : null,
          goldThreshold: GOLD_UPGRADE_THRESHOLD,
        },
        unreadNotifications: c.repos.notifications.unreadCount(user.id),
      });
    }),
  );

  r.patch(
    '/me',
    h<AuthedRequest>((req, res) => res.json(toPublicUser(c.repos.users.updateProfile(req.auth!.userId, profileSchema.parse(req.body))))),
  );

  r.get('/me/notifications', h<AuthedRequest>((req, res) => res.json(c.repos.notifications.findByUser(req.auth!.userId))));

  r.post(
    '/me/notifications/read-all',
    h<AuthedRequest>((req, res) => {
      c.repos.notifications.markAllRead(req.auth!.userId);
      res.status(204).end();
    }),
  );

  r.post(
    '/me/notifications/:id/read',
    h<AuthedRequest>((req, res) => {
      c.repos.notifications.markRead(req.auth!.userId, idParam.parse(req.params).id);
      res.status(204).end();
    }),
  );

  // --- Замовлення -----------------------------------------------------------

  r.post('/orders/quote', h<AuthedRequest>((req, res) => res.json(c.orders.quote(req.auth!.userId, quoteSchema.parse(req.body) as any))));

  r.post('/orders', h<AuthedRequest>((req, res) => res.status(201).json(c.orders.placeOrder(req.auth!.userId, checkoutSchema.parse(req.body)))));

  r.get(
    '/orders',
    h<AuthedRequest>((req, res) =>
      res.json(
        c.repos.orders.findAll({ userId: req.auth!.userId }).map((o) => ({ ...o, canCancel: stateOf(o.status).canCancel() })),
      ),
    ),
  );

  r.get(
    '/orders/:id',
    h<AuthedRequest>((req, res) => {
      const o = c.orders.getForUser(idParam.parse(req.params).id, req.auth!.userId, req.auth!.role === 'admin');
      res.json({ ...o, canCancel: stateOf(o.status).canCancel() });
    }),
  );

  r.post(
    '/orders/:id/cancel',
    h<AuthedRequest>((req, res) =>
      res.json(c.orders.cancel(idParam.parse(req.params).id, { userId: req.auth!.userId, isAdmin: false })),
    ),
  );

  return r;
}
