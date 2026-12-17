import { Router } from 'express';
import { Container } from '../../container';
import { stateOf, STATUS_TITLES } from '../../domain/order/states/OrderState';
import { DomainError } from '../../domain/types';
import { toPublicUser } from '../../infrastructure/repositories/UserRepository';
import { authenticate, AuthedRequest, requireRole } from '../middleware/auth';
import { h } from '../middleware/errors';
import {
  bonusAdjustSchema,
  bouquetSchema,
  cardSchema,
  flowerSchema,
  idParam,
  optionSchema,
  promotionSchema,
  salonSchema,
  settingsSchema,
} from '../schemas';
import { z } from 'zod';

/** Адмін-панель: керування каталогом, салонами, замовленнями, клієнтами, налаштуваннями і звіти. */
export function adminRoutes(c: Container): Router {
  const r = Router();
  r.use(authenticate(c.auth), requireRole('admin'));

  // --- Дашборд ---------------------------------------------------------------
  r.get(
    '/stats',
    h((_req, res) => {
      const { today, month } = c.repos.orders.revenueSummary();
      const lowStock = c.repos.flowers.findAll().filter((f) => f.stock < 30);
      res.json({
        today,
        month,
        byStatus: c.repos.orders.countByStatus(),
        customers: c.repos.users.findAll('customer').length,
        lowStock,
      });
    }),
  );

  // --- Замовлення --------------------------------------------------------------
  r.get(
    '/orders',
    h((req, res) => {
      const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
      res.json(
        c.repos.orders.findAll({ status }).map((o) => {
          const st = stateOf(o.status);
          return { ...o, statusTitle: STATUS_TITLES[o.status], nextAction: st.nextActionLabel(o), canCancel: st.canCancel() };
        }),
      );
    }),
  );

  r.get(
    '/orders/:id',
    h((req, res) => {
      const o = c.repos.orders.findById(idParam.parse(req.params).id);
      if (!o) throw new DomainError('Замовлення не знайдено', 404);
      const st = stateOf(o.status);
      res.json({ ...o, statusTitle: STATUS_TITLES[o.status], nextAction: st.nextActionLabel(o), canCancel: st.canCancel() });
    }),
  );

  r.post(
    '/orders/:id/advance',
    h((req, res) => {
      const note = z.object({ note: z.string().max(200).optional() }).parse(req.body ?? {}).note;
      res.json(c.orders.advance(idParam.parse(req.params).id, note));
    }),
  );

  r.post(
    '/orders/:id/cancel',
    h<AuthedRequest>((req, res) => {
      const reason = z.object({ reason: z.string().max(200).optional() }).parse(req.body ?? {}).reason;
      res.json(c.orders.cancel(idParam.parse(req.params).id, { userId: req.auth!.userId, isAdmin: true }, reason));
    }),
  );

  // --- Букети ------------------------------------------------------------------
  r.get('/bouquets', h((_req, res) => res.json(c.catalog.list({ includeInactive: true }))));
  r.post('/bouquets', h((req, res) => res.status(201).json(c.catalog.saveBouquet(bouquetSchema.parse(req.body)))));
  r.put('/bouquets/:id', h((req, res) => res.json(c.catalog.saveBouquet(bouquetSchema.parse(req.body), idParam.parse(req.params).id))));
  r.delete(
    '/bouquets/:id',
    h((req, res) => {
      c.catalog.deactivateBouquet(idParam.parse(req.params).id);
      res.status(204).end();
    }),
  );

  // --- Квіти / склад -------------------------------------------------------------
  r.get('/flowers', h((_req, res) => res.json(c.repos.flowers.findAll(true))));
  r.post(
    '/flowers',
    h((req, res) => {
      const f = c.repos.flowers.create(flowerSchema.parse(req.body));
      c.bus.publish({ type: 'catalog.changed' });
      res.status(201).json(f);
    }),
  );
  r.put(
    '/flowers/:id',
    h((req, res) => {
      const f = c.repos.flowers.update(idParam.parse(req.params).id, flowerSchema.parse(req.body));
      if (!f) throw new DomainError('Квітку не знайдено', 404);
      c.bus.publish({ type: 'catalog.changed' });
      res.json(f);
    }),
  );
  r.delete(
    '/flowers/:id',
    h((req, res) => {
      c.repos.flowers.deactivate(idParam.parse(req.params).id);
      c.bus.publish({ type: 'catalog.changed' });
      res.status(204).end();
    }),
  );

  // --- Салони ------------------------------------------------------------------
  r.get('/salons', h((_req, res) => res.json(c.repos.salons.findAll(true))));
  r.post('/salons', h((req, res) => res.status(201).json(c.repos.salons.create(salonSchema.parse(req.body)))));
  r.put(
    '/salons/:id',
    h((req, res) => {
      const s = c.repos.salons.update(idParam.parse(req.params).id, salonSchema.parse(req.body));
      if (!s) throw new DomainError('Салон не знайдено', 404);
      res.json(s);
    }),
  );
  r.delete(
    '/salons/:id',
    h((req, res) => {
      c.repos.salons.deactivate(idParam.parse(req.params).id);
      res.status(204).end();
    }),
  );

  // --- Опції (упаковка, стрічки, листівки, декор) ------------------------------
  r.get('/options', h((_req, res) => res.json(c.repos.options.findAll(true))));
  r.post('/options', h((req, res) => res.status(201).json(c.repos.options.create(optionSchema.parse(req.body)))));
  r.put(
    '/options/:id',
    h((req, res) => {
      const o = c.repos.options.update(idParam.parse(req.params).id, optionSchema.parse(req.body));
      if (!o) throw new DomainError('Опцію не знайдено', 404);
      res.json(o);
    }),
  );
  r.delete(
    '/options/:id',
    h((req, res) => {
      c.repos.options.deactivate(idParam.parse(req.params).id);
      res.status(204).end();
    }),
  );

  // --- Клієнти та лояльність ---------------------------------------------------------
  r.get('/users', h((_req, res) => res.json(c.repos.users.findAll().map(toPublicUser))));
  r.patch(
    '/users/:id/card',
    h((req, res) => {
      const { id } = idParam.parse(req.params);
      const { cardType } = cardSchema.parse(req.body);
      if (!c.repos.users.findById(id)) throw new DomainError('Користувача не знайдено', 404);
      c.repos.users.setCardType(id, cardType);
      const titles = { bonus: 'Бонусна', gold: 'Gold', social: 'Соціальна' };
      c.notifications.notify(id, {
        type: 'bonus',
        title: 'Змінено тип картки',
        message: `Вам призначено картку «${titles[cardType]}». Переглянути переваги можна в особистому кабінеті.`,
      });
      res.json(toPublicUser(c.repos.users.findById(id)!));
    }),
  );
  r.post(
    '/users/:id/bonus',
    h((req, res) => {
      const { id } = idParam.parse(req.params);
      const { delta, reason } = bonusAdjustSchema.parse(req.body);
      const user = c.repos.users.findById(id);
      if (!user) throw new DomainError('Користувача не знайдено', 404);
      if (user.bonusBalance + delta < 0) throw new DomainError('Баланс бонусів не може бути відʼємним');
      const balance = c.repos.users.changeBonus(id, delta);
      if (delta > 0)
        c.notifications.notify(id, {
          type: 'bonus',
          title: `+${delta} бонусів`,
          message: `${reason ?? 'Нарахування від салону'}. Ваш баланс: ${balance}.`,
        });
      res.json(toPublicUser(c.repos.users.findById(id)!));
    }),
  );

  // --- Акції / розсилки ----------------------------------------------------------
  r.post(
    '/promotions',
    h((req, res) => {
      const p = promotionSchema.parse(req.body);
      c.bus.publish({ type: 'promotion.published', ...p });
      res.status(202).json({ sent: c.repos.users.findAll('customer').length });
    }),
  );

  // --- Налаштування ----------------------------------------------------------------
  r.get('/settings', h((_req, res) => res.json(c.repos.settings.getAll())));
  r.put(
    '/settings',
    h((req, res) => {
      const s = settingsSchema.parse(req.body);
      for (const [k, v] of Object.entries(s)) if (v !== undefined) c.repos.settings.set(k, String(v));
      res.json(c.repos.settings.getAll());
    }),
  );

  // --- Звіти -----------------------------------------------------------------------
  r.get('/reports', h((_req, res) => res.json(c.reports.list())));
  r.get(
    '/reports/:code',
    h((req, res) => {
      const q = req.query as Record<string, string | undefined>;
      const result = c.reports.run(String(req.params.code), { from: q.from, to: q.to });
      if (q.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${result.code}_${result.params.from}_${result.params.to}.csv"`);
        return res.send(c.reports.toCsv(result));
      }
      res.json(result);
    }),
  );

  return r;
}
