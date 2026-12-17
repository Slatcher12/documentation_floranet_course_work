import { EventBus, EventSubscriber } from '../domain/events/EventBus';
import { STATUS_TITLES } from '../domain/order/states/OrderState';
import { Order, User } from '../domain/types';
import { NotificationChannel, NotificationMessage } from '../infrastructure/notifications/channels';
import { UserRepository } from '../infrastructure/repositories/UserRepository';

/**
 * GoF Observer (ConcreteObserver) — реагує на доменні події і розсилає
 * повідомлення користувачам усіма доступними каналами (in-app, e-mail, SMS).
 */
export class NotificationService implements EventSubscriber {
  constructor(private readonly users: UserRepository, private readonly channels: NotificationChannel[]) {}

  subscribe(bus: EventBus): void {
    bus.on('order.created', ({ order }) =>
      this.notify(order.userId, {
        type: 'order',
        title: `Замовлення №${order.id} прийнято`,
        message: `Дякуємо! Сума до сплати ${order.total.toFixed(2)} грн. Ми повідомимо, коли букет буде готовий.`,
      }),
    );

    bus.on('order.status_changed', ({ order, to }) => this.notify(order.userId, this.statusMessage(order, to)));

    bus.on('order.cancelled', ({ order, byAdmin }) =>
      this.notify(order.userId, {
        type: 'order',
        title: `Замовлення №${order.id} скасовано`,
        message: byAdmin
          ? 'Замовлення скасовано салоном. Списані бонуси повернуто на ваш рахунок.'
          : 'Ви скасували замовлення. Списані бонуси повернуто на рахунок.',
      }),
    );

    bus.on('bonus.accrued', ({ userId, amount, orderId, balance }) =>
      this.notify(userId, {
        type: 'bonus',
        title: `+${amount} бонусів`,
        message: `За замовлення №${orderId} нараховано ${amount} бонусів. Ваш баланс: ${balance}.`,
      }),
    );

    bus.on('card.upgraded', ({ userId, cardTitle }) =>
      this.notify(userId, {
        type: 'bonus',
        title: 'Вітаємо з новою карткою!',
        message: `Вашу картку підвищено до рівня «${cardTitle}». Тепер доставка для вас безкоштовна.`,
      }),
    );

    bus.on('bouquet.created', ({ bouquet }) => {
      if (!bouquet.isNew) return;
      this.broadcast({
        type: 'news',
        title: `Новинка: «${bouquet.name}»`,
        message: bouquet.description ?? 'У каталозі зʼявився новий букет — завітайте подивитися!',
      });
    });

    bus.on('promotion.published', ({ title, message }) => this.broadcast({ type: 'promo', title, message }));
  }

  private statusMessage(order: Order, to: Order['status']): NotificationMessage {
    if (to === 'ready')
      return {
        type: 'order',
        title: `Замовлення №${order.id} готове! 💐`,
        message:
          order.deliveryMethod === 'pickup'
            ? `Букет чекає на вас у салоні «${order.salon?.name ?? ''}» (${order.salon?.address ?? ''}).`
            : 'Букет зібрано, найближчим часом його передадуть курʼєру.',
      };
    if (to === 'delivering')
      return { type: 'order', title: `Замовлення №${order.id} в дорозі`, message: 'Курʼєр уже везе букет отримувачу.' };
    if (to === 'completed')
      return { type: 'order', title: `Замовлення №${order.id} виконано`, message: 'Дякуємо, що обираєте FloraNet!' };
    return {
      type: 'order',
      title: `Замовлення №${order.id}: ${STATUS_TITLES[to].toLowerCase()}`,
      message: `Статус змінено на «${STATUS_TITLES[to]}».`,
    };
  }

  notify(userId: number, msg: NotificationMessage): void {
    const user = this.users.findById(userId);
    if (user) this.dispatch(user, msg);
  }

  broadcast(msg: NotificationMessage): number {
    const customers = this.users.findAll('customer');
    customers.forEach((u) => this.dispatch(u, msg));
    return customers.length;
  }

  private dispatch(user: User, msg: NotificationMessage): void {
    for (const channel of this.channels) {
      if (!channel.supports(user)) continue;
      try {
        channel.send(user, msg);
      } catch (e) {
        console.error(`[notify:${channel.name}]`, e);
      }
    }
  }
}
