import { DeliveryStrategyFactory } from '../domain/delivery/DeliveryStrategy';
import { EventBus } from '../domain/events/EventBus';
import { LoyaltyCardFactory, MAX_BONUS_SHARE } from '../domain/loyalty/LoyaltyCard';
import { stateOf } from '../domain/order/states/OrderState';
import { buildCheckoutValidationChain } from '../domain/order/validation/OrderValidator';
import { DeliveryMethod, DomainError, Order, round2 } from '../domain/types';
import { Database } from '../infrastructure/db/Database';
import { FlowerRepository, SalonRepository, SettingsRepository } from '../infrastructure/repositories/CatalogRepositories';
import { OrderRepository } from '../infrastructure/repositories/OrderRepository';
import { UserRepository } from '../infrastructure/repositories/UserRepository';
import { CartLineInput, PricedLine, PricingService } from './PricingService';

export interface CheckoutInput {
  items: CartLineInput[];
  salonId: number;
  deliveryMethod: DeliveryMethod;
  deliveryAddress?: string | null;
  deliveryDate?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  greetingText?: string | null;
  useBonus?: number;
}

export interface CheckoutQuote {
  lines: PricedLine[];
  eventCode: string | null;
  subtotal: number;
  discount: number;
  cardType: string;
  cardTitle: string;
  bonusAvailable: number;
  bonusMaxUsable: number;
  bonusUsed: number;
  deliveryMethod: string;
  deliveryTitle: string;
  deliveryCost: number;
  total: number;
  bonusToEarn: number;
}

/**
 * GoF Facade — єдина точка входу для оформлення та супроводу замовлення.
 *
 * Контролер викликає `quote()`/`placeOrder()`/`advance()`/`cancel()`, а фасад
 * координує підсистеми: ціноутворення (Composite+Builder+Decorator),
 * лояльність (Strategy+Factory Method), доставку (Strategy), валідацію
 * (Chain of Responsibility), життєвий цикл (State), склад і БД (транзакція)
 * та публікацію подій (Observer). Це також GRASP Controller.
 */
export class OrderFacade {
  constructor(
    private readonly pricing: PricingService,
    private readonly orders: OrderRepository,
    private readonly users: UserRepository,
    private readonly salons: SalonRepository,
    private readonly flowers: FlowerRepository,
    private readonly settings: SettingsRepository,
    private readonly bus: EventBus = EventBus.getInstance(),
  ) {}

  quote(userId: number, input: CheckoutInput): CheckoutQuote {
    const user = this.users.findById(userId);
    if (!user) throw new DomainError('Користувача не знайдено', 404);

    const { lines, subtotal } = this.pricing.priceCart(input.items ?? []);
    const eventCode = this.dominantEvent(lines);
    const card = LoyaltyCardFactory.create(user.cardType);
    const delivery = DeliveryStrategyFactory.create(input.deliveryMethod ?? 'pickup');

    const discount = Math.min(card.calculateDiscount(subtotal, eventCode), subtotal);
    const goodsAfterDiscount = round2(subtotal - discount);
    const bonusMaxUsable = Math.min(user.bonusBalance, Math.floor(goodsAfterDiscount * MAX_BONUS_SHARE));
    const bonusUsed = Math.min(Math.max(0, Math.trunc(Number(input.useBonus) || 0)), bonusMaxUsable);
    const deliveryCost = delivery.calculateCost({
      goodsTotal: goodsAfterDiscount,
      freeDeliveryPerk: card.hasFreeDelivery(),
      settings: {
        standardPrice: this.settings.getNumber('delivery_standard_price', 120),
        expressPrice: this.settings.getNumber('delivery_express_price', 250),
        freeDeliveryThreshold: this.settings.getNumber('free_delivery_threshold', 2500),
      },
    });
    const total = round2(goodsAfterDiscount - bonusUsed + deliveryCost);

    return {
      lines,
      eventCode,
      subtotal,
      discount,
      cardType: card.type,
      cardTitle: card.title,
      bonusAvailable: user.bonusBalance,
      bonusMaxUsable,
      bonusUsed,
      deliveryMethod: delivery.code,
      deliveryTitle: delivery.title,
      deliveryCost,
      total,
      bonusToEarn: card.calculateBonus(goodsAfterDiscount - bonusUsed),
    };
  }

  placeOrder(userId: number, input: CheckoutInput): Order {
    const user = this.users.findById(userId)!;
    const q = this.quote(userId, input);
    const delivery = DeliveryStrategyFactory.create(input.deliveryMethod);

    buildCheckoutValidationChain().validate({
      lines: q.lines,
      salon: this.salons.findById(Number(input.salonId)),
      delivery,
      deliveryAddress: input.deliveryAddress ?? null,
      deliveryDate: input.deliveryDate ?? null,
      recipientPhone: input.recipientPhone ?? user.phone,
      bonusRequested: q.bonusUsed,
      bonusBalance: user.bonusBalance,
      stockLookup: (id) => this.flowers.findById(id)?.stock ?? 0,
    });

    const order = Database.getInstance().transaction(() => {
      for (const line of q.lines)
        for (const c of line.composition) this.flowers.changeStock(c.flowerId, -c.quantity * line.quantity);
      if (q.bonusUsed > 0) this.users.changeBonus(userId, -q.bonusUsed);

      return this.orders.create({
        userId,
        salonId: Number(input.salonId),
        status: 'new',
        eventCode: q.eventCode,
        deliveryMethod: delivery.code,
        deliveryAddress: delivery.requiresAddress ? input.deliveryAddress?.trim() ?? null : null,
        deliveryDate: input.deliveryDate ?? null,
        recipientName: input.recipientName?.trim() || user.fullName,
        recipientPhone: input.recipientPhone?.trim() || user.phone,
        greetingText: input.greetingText?.trim() || null,
        cardType: user.cardType,
        subtotal: q.subtotal,
        discount: q.discount,
        bonusUsed: q.bonusUsed,
        deliveryCost: q.deliveryCost,
        total: q.total,
        items: q.lines,
      });
    });

    this.bus.publish({ type: 'order.created', order });
    return order;
  }

  /** Перехід замовлення у наступний стан (адміністратор/флорист). */
  advance(orderId: number, note?: string): Order {
    const order = this.getOrThrow(orderId);
    const from = order.status;
    const next = stateOf(from).advance(order);
    this.orders.updateStatus(orderId, next.status, note ?? null);
    const updated = this.orders.findById(orderId)!;
    this.bus.publish({ type: 'order.status_changed', order: updated, from, to: next.status });
    return this.orders.findById(orderId)!;
  }

  cancel(orderId: number, actor: { userId: number; isAdmin: boolean }, reason?: string): Order {
    const order = this.getOrThrow(orderId);
    if (!actor.isAdmin && order.userId !== actor.userId) throw new DomainError('Замовлення не знайдено', 404);
    const next = stateOf(order.status).cancel();

    Database.getInstance().transaction(() => {
      // Повертаємо квіти на склад і списані бонуси клієнту.
      for (const item of order.items)
        for (const c of item.composition) this.flowers.changeStock(c.flowerId, c.quantity * item.quantity);
      if (order.bonusUsed > 0) this.users.changeBonus(order.userId, order.bonusUsed);
      this.orders.updateStatus(orderId, next.status, reason ?? (actor.isAdmin ? 'Скасовано адміністратором' : 'Скасовано клієнтом'));
    });

    const updated = this.orders.findById(orderId)!;
    this.bus.publish({ type: 'order.cancelled', order: updated, byAdmin: actor.isAdmin });
    return updated;
  }

  getForUser(orderId: number, userId: number, isAdmin: boolean): Order {
    const order = this.getOrThrow(orderId);
    if (!isAdmin && order.userId !== userId) throw new DomainError('Замовлення не знайдено', 404);
    return order;
  }

  private getOrThrow(orderId: number): Order {
    const order = this.orders.findById(orderId);
    if (!order) throw new DomainError('Замовлення не знайдено', 404);
    return order;
  }

  /** Подія замовлення — та, що зустрічається у позиціях найчастіше. */
  private dominantEvent(lines: PricedLine[]): string | null {
    const counts = new Map<string, number>();
    for (const l of lines) if (l.eventCode) counts.set(l.eventCode, (counts.get(l.eventCode) ?? 0) + l.quantity);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
}
