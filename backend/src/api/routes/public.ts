import { Router } from 'express';
import { Container } from '../../container';
import { DeliveryStrategyFactory } from '../../domain/delivery/DeliveryStrategy';
import { LoyaltyCardFactory } from '../../domain/loyalty/LoyaltyCard';
import { h } from '../middleware/errors';
import { cartLineSchema, idParam } from '../schemas';
import { z } from 'zod';

/** Публічні ресурси каталогу: не потребують авторизації. */
export function publicRoutes(c: Container): Router {
  const r = Router();

  r.get('/events', h((_req, res) => res.json(c.repos.events.findAll())));

  r.get('/events/:code/offer', h((req, res) => res.json(c.catalog.eventOffer(String(req.params.code)))));

  r.get(
    '/bouquets',
    h((req, res) => {
      const q = req.query as Record<string, string | undefined>;
      res.json(
        c.catalog.list({
          event: q.event || undefined,
          search: q.search?.trim() || undefined,
          isNew: q.isNew === 'true' || undefined,
          minPrice: q.minPrice ? Number(q.minPrice) : undefined,
          maxPrice: q.maxPrice ? Number(q.maxPrice) : undefined,
          sort: q.sort,
        }),
      );
    }),
  );

  r.get('/bouquets/:id', h((req, res) => res.json(c.catalog.get(idParam.parse(req.params).id))));

  r.get('/flowers', h((_req, res) => res.json(c.repos.flowers.findAll())));
  r.get('/options', h((_req, res) => res.json(c.repos.options.findAll())));
  r.get('/salons', h((_req, res) => res.json(c.repos.salons.findAll())));

  r.get(
    '/delivery-methods',
    h((_req, res) =>
      res.json(
        DeliveryStrategyFactory.all().map((d) => ({
          code: d.code,
          title: d.title,
          requiresAddress: d.requiresAddress,
          etaText: d.etaText,
        })),
      ),
    ),
  );

  r.get(
    '/loyalty-cards',
    h((_req, res) => res.json(LoyaltyCardFactory.all().map((card) => ({ type: card.type, title: card.title, perks: card.perks })))),
  );

  r.get(
    '/settings/public',
    h((_req, res) =>
      res.json({
        deliveryStandardPrice: c.repos.settings.getNumber('delivery_standard_price', 120),
        deliveryExpressPrice: c.repos.settings.getNumber('delivery_express_price', 250),
        freeDeliveryThreshold: c.repos.settings.getNumber('free_delivery_threshold', 2500),
        customAssemblyFee: c.repos.settings.getNumber('custom_assembly_fee', 150),
      }),
    ),
  );

  /** Розрахунок вартості позицій кошика (без персональних знижок). */
  r.post(
    '/pricing/quote',
    h((req, res) => {
      const items = z.object({ items: z.array(cartLineSchema).max(30) }).parse(req.body).items;
      res.json(c.pricing.priceCart(items));
    }),
  );

  return r;
}
