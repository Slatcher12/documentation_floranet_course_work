import { DomainError, Salon } from '../../types';
import { DeliveryStrategy } from '../../delivery/DeliveryStrategy';
import { CompositionLine } from '../../types';

/** Дані, які перевіряє ланцюжок перед створенням замовлення. */
export interface CheckoutDraft {
  lines: { name: string; quantity: number; composition: CompositionLine[] }[];
  salon: Salon | undefined;
  delivery: DeliveryStrategy;
  deliveryAddress: string | null;
  deliveryDate: string | null;
  recipientPhone: string | null;
  bonusRequested: number;
  bonusBalance: number;
  stockLookup: (flowerId: number) => number;
}

/**
 * GoF Chain of Responsibility — послідовна валідація оформлення замовлення.
 *
 * Кожен обробник перевіряє одне правило (SRP) і передає запит далі.
 * Порядок ланцюжка задається у фабричній функції `buildCheckoutValidationChain`,
 * тож нові правила додаються без змін в існуючих (OCP).
 */
export abstract class OrderValidator {
  private nextHandler: OrderValidator | null = null;

  setNext(handler: OrderValidator): OrderValidator {
    this.nextHandler = handler;
    return handler;
  }

  validate(draft: CheckoutDraft): void {
    this.check(draft);
    this.nextHandler?.validate(draft);
  }

  protected abstract check(draft: CheckoutDraft): void;
}

export class NotEmptyValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    if (!d.lines.length) throw new DomainError('Кошик порожній');
    if (d.lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > 50))
      throw new DomainError('Кількість букетів у позиції має бути від 1 до 50');
  }
}

export class SalonValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    if (!d.salon || !d.salon.active) throw new DomainError('Оберіть діючий салон для виконання замовлення');
  }
}

export class DeliveryAddressValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    if (d.delivery.requiresAddress && (!d.deliveryAddress || d.deliveryAddress.trim().length < 5))
      throw new DomainError('Для курʼєрської доставки вкажіть адресу');
    if (d.delivery.requiresAddress && (!d.recipientPhone || d.recipientPhone.trim().length < 7))
      throw new DomainError('Для доставки вкажіть телефон отримувача');
  }
}

export class DeliveryDateValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    if (!d.deliveryDate) return;
    const date = new Date(d.deliveryDate);
    if (Number.isNaN(date.getTime())) throw new DomainError('Некоректна дата доставки');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) throw new DomainError('Дата доставки не може бути в минулому');
  }
}

export class StockValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    const need = new Map<number, { name: string; qty: number }>();
    for (const line of d.lines)
      for (const c of line.composition) {
        const prev = need.get(c.flowerId);
        need.set(c.flowerId, { name: c.name, qty: (prev?.qty ?? 0) + c.quantity * line.quantity });
      }
    for (const [flowerId, { name, qty }] of need) {
      const available = d.stockLookup(flowerId);
      if (available < qty)
        throw new DomainError(`Недостатньо «${name}» на складі: потрібно ${qty}, є ${available}`, 409, 'OUT_OF_STOCK');
    }
  }
}

export class BonusValidator extends OrderValidator {
  protected check(d: CheckoutDraft): void {
    if (d.bonusRequested < 0 || !Number.isInteger(d.bonusRequested))
      throw new DomainError('Кількість бонусів має бути цілим невідʼємним числом');
    if (d.bonusRequested > d.bonusBalance) throw new DomainError('Недостатньо бонусів на рахунку');
  }
}

export function buildCheckoutValidationChain(): OrderValidator {
  const head = new NotEmptyValidator();
  head
    .setNext(new SalonValidator())
    .setNext(new DeliveryAddressValidator())
    .setNext(new DeliveryDateValidator())
    .setNext(new BonusValidator())
    .setNext(new StockValidator());
  return head;
}
