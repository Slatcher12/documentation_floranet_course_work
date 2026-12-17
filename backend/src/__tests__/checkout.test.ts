import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';

process.env.OUTBOX_DIR = path.join(os.tmpdir(), 'floranet-test-outbox');

import { createContainer, Container } from '../container';
import { EventBus } from '../domain/events/EventBus';
import { Database } from '../infrastructure/db/Database';
import { seed } from '../infrastructure/db/seed';

/** Інтеграційний тест фасаду замовлень на in-memory БД. */
describe('OrderService (integration)', () => {
  let c: Container;
  const OLENA = 2; // gold
  const ANDRIY = 3; // bonus

  beforeEach(() => {
    EventBus.reset();
    Database.useInMemory();
    seed();
    c = createContainer();
  });

  it('places an order, reserves stock and notifies the customer', () => {
    const stockBefore = c.repos.flowers.findById(1)!.stock;
    const order = c.orders.placeOrder(ANDRIY, {
      items: [{ kind: 'catalog', bouquetId: 6, quantity: 1 }],
      salonId: 1,
      deliveryMethod: 'pickup',
    });
    expect(order.status).toBe('new');
    expect(order.subtotal).toBe(25 * 65 + 4 * 25 + 150);
    expect(c.repos.flowers.findById(1)!.stock).toBe(stockBefore - 25);
    expect(c.repos.notifications.findByUser(ANDRIY)[0].title).toContain(`№${order.id}`);
  });

  it('gives gold card a discount and free express delivery', () => {
    const q = c.orders.quote(OLENA, { items: [{ kind: 'catalog', bouquetId: 11, quantity: 1 }], salonId: 1, deliveryMethod: 'express' });
    expect(q.discount).toBeCloseTo(q.subtotal * 0.1, 2);
    expect(q.deliveryCost).toBe(0);
  });

  it('accrues bonuses on completion and restores stock on cancel', () => {
    const order = c.orders.placeOrder(ANDRIY, { items: [{ kind: 'catalog', bouquetId: 11, quantity: 1 }], salonId: 1, deliveryMethod: 'pickup' });
    const before = c.repos.users.findById(ANDRIY)!.bonusBalance;
    for (let i = 0; i < 4; i++) c.orders.advance(order.id);
    const done = c.repos.orders.findById(order.id)!;
    expect(done.status).toBe('completed');
    expect(done.bonusEarned).toBe(Math.floor(done.total * 0.05));
    expect(c.repos.users.findById(ANDRIY)!.bonusBalance).toBe(before + done.bonusEarned);

    const tulipStock = c.repos.flowers.findById(4)!.stock;
    const o2 = c.orders.placeOrder(ANDRIY, { items: [{ kind: 'catalog', bouquetId: 11, quantity: 2 }], salonId: 1, deliveryMethod: 'pickup' });
    expect(c.repos.flowers.findById(4)!.stock).toBe(tulipStock - 42);
    c.orders.cancel(o2.id, { userId: ANDRIY, isAdmin: false });
    expect(c.repos.flowers.findById(4)!.stock).toBe(tulipStock);
  });

  it('limits bonus payment to 30% of goods', () => {
    c.repos.users.changeBonus(ANDRIY, 10_000);
    const q = c.orders.quote(ANDRIY, { items: [{ kind: 'catalog', bouquetId: 11, quantity: 1 }], salonId: 1, deliveryMethod: 'pickup', useBonus: 10_000 });
    expect(q.bonusUsed).toBe(Math.floor(q.subtotal * 0.3));
  });

  it('broadcasts a notification when a new bouquet is added', () => {
    c.catalog.saveBouquet({ name: 'Тест', description: 'Новинка', eventCode: null, workFee: 0, imageUrl: null, isNew: true, active: true, items: [{ flowerId: 1, quantity: 3 }] });
    expect(c.repos.notifications.findByUser(OLENA)[0].type).toBe('news');
  });

  it('builds reports for a period', () => {
    c.orders.placeOrder(ANDRIY, { items: [{ kind: 'catalog', bouquetId: 6, quantity: 1 }], salonId: 1, deliveryMethod: 'pickup' });
    const r = c.reports.run('top-bouquets', {});
    expect(r.rows[0].name).toBe('Пристрасть');
    expect(() => c.reports.run('top-bouquets', { from: '2026-02-01', to: '2026-01-01' })).toThrow();
  });
});
