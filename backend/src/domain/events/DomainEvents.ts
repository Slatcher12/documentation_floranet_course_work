import { Bouquet, Order, OrderStatus } from '../types';

/** Перелік доменних подій системи (дискримінуюче обʼєднання). */
export type DomainEvent =
  | { type: 'order.created'; order: Order }
  | { type: 'order.status_changed'; order: Order; from: OrderStatus; to: OrderStatus }
  | { type: 'order.cancelled'; order: Order; byAdmin: boolean }
  | { type: 'bonus.accrued'; userId: number; amount: number; orderId: number; balance: number }
  | { type: 'card.upgraded'; userId: number; cardTitle: string }
  | { type: 'bouquet.created'; bouquet: Bouquet }
  | { type: 'catalog.changed' }
  | { type: 'promotion.published'; title: string; message: string };

export type DomainEventType = DomainEvent['type'];
export type EventOf<T extends DomainEventType> = Extract<DomainEvent, { type: T }>;
