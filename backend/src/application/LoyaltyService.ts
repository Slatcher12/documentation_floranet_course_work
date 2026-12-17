import { EventBus, EventSubscriber } from '../domain/events/EventBus';
import { GOLD_UPGRADE_THRESHOLD, LoyaltyCardFactory } from '../domain/loyalty/LoyaltyCard';
import { round2 } from '../domain/types';
import { Database } from '../infrastructure/db/Database';
import { OrderRepository } from '../infrastructure/repositories/OrderRepository';
import { UserRepository } from '../infrastructure/repositories/UserRepository';

/**
 * GoF Observer (ConcreteObserver) — програма лояльності.
 * Коли замовлення переходить у стан "Виконане", нараховує бонуси за
 * стратегією картки клієнта та, за потреби, підвищує бонусну картку до gold.
 */
export class LoyaltyService implements EventSubscriber {
  constructor(
    private readonly users: UserRepository,
    private readonly orders: OrderRepository,
    private readonly bus: EventBus = EventBus.getInstance(),
  ) {}

  subscribe(bus: EventBus): void {
    bus.on('order.status_changed', ({ order, to }) => {
      if (to !== 'completed') return;

      const card = LoyaltyCardFactory.create(order.cardType);
      const paidForGoods = round2(order.subtotal - order.discount - order.bonusUsed);
      const amount = card.calculateBonus(paidForGoods);

      const { balance, totalSpent } = Database.getInstance().transaction(() => {
        this.orders.setBonusEarned(order.id, amount);
        return {
          balance: amount > 0 ? this.users.changeBonus(order.userId, amount) : this.users.findById(order.userId)!.bonusBalance,
          totalSpent: this.users.addSpent(order.userId, order.total),
        };
      });
      if (amount > 0) this.bus.publish({ type: 'bonus.accrued', userId: order.userId, amount, orderId: order.id, balance });

      const user = this.users.findById(order.userId)!;
      if (user.cardType === 'bonus' && totalSpent >= GOLD_UPGRADE_THRESHOLD) {
        this.users.setCardType(user.id, 'gold');
        this.bus.publish({ type: 'card.upgraded', userId: user.id, cardTitle: LoyaltyCardFactory.create('gold').title });
      }
    });
  }
}
