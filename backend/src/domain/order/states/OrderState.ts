import { DeliveryMethod, DomainError, OrderStatus } from '../../types';

/** Контекст, з яким працюють стани (мінімальний інтерфейс замовлення). */
export interface OrderStateContext {
  status: OrderStatus;
  deliveryMethod: DeliveryMethod;
}

/**
 * GoF State — життєвий цикл замовлення.
 *
 *   new ─► confirmed ─► assembling ─► ready ─┬─► delivering ─► completed   (доставка)
 *    │         │                             └─► completed                 (самовивіз)
 *    └─────────┴─► cancelled
 *
 * Кожен стан сам знає, у який стан можна перейти та чи дозволене скасування.
 * Це прибирає з сервісів громіздкі `switch (status)` та гарантує коректність переходів.
 */
export abstract class OrderState {
  abstract readonly status: OrderStatus;
  abstract readonly title: string;

  /** Наступний стан у "щасливому" сценарії або null, якщо стан фінальний. */
  next(_ctx: OrderStateContext): OrderState | null {
    return null;
  }

  canCancel(): boolean {
    return false;
  }

  cancel(): OrderState {
    if (!this.canCancel()) throw new DomainError(`Замовлення у статусі «${this.title}» скасувати не можна`, 409);
    return new CancelledState();
  }

  advance(ctx: OrderStateContext): OrderState {
    const n = this.next(ctx);
    if (!n) throw new DomainError(`Замовлення у статусі «${this.title}» вже завершене`, 409);
    return n;
  }

  isFinal(): boolean {
    return false;
  }

  /** Підпис кнопки для адміністратора. */
  nextActionLabel(ctx: OrderStateContext): string | null {
    const n = this.next(ctx);
    return n ? `→ ${n.title}` : null;
  }
}

export class NewState extends OrderState {
  readonly status = 'new' as const;
  readonly title = 'Нове';
  next(): OrderState {
    return new ConfirmedState();
  }
  canCancel(): boolean {
    return true;
  }
}

export class ConfirmedState extends OrderState {
  readonly status = 'confirmed' as const;
  readonly title = 'Підтверджене';
  next(): OrderState {
    return new AssemblingState();
  }
  canCancel(): boolean {
    return true;
  }
}

export class AssemblingState extends OrderState {
  readonly status = 'assembling' as const;
  readonly title = 'Збирається флористом';
  next(): OrderState {
    return new ReadyState();
  }
}

export class ReadyState extends OrderState {
  readonly status = 'ready' as const;
  readonly title = 'Готове';
  next(ctx: OrderStateContext): OrderState {
    return ctx.deliveryMethod === 'pickup' ? new CompletedState() : new DeliveringState();
  }
}

export class DeliveringState extends OrderState {
  readonly status = 'delivering' as const;
  readonly title = 'Доставляється';
  next(): OrderState {
    return new CompletedState();
  }
}

export class CompletedState extends OrderState {
  readonly status = 'completed' as const;
  readonly title = 'Виконане';
  isFinal(): boolean {
    return true;
  }
}

export class CancelledState extends OrderState {
  readonly status = 'cancelled' as const;
  readonly title = 'Скасоване';
  isFinal(): boolean {
    return true;
  }
}

const STATES: Record<OrderStatus, () => OrderState> = {
  new: () => new NewState(),
  confirmed: () => new ConfirmedState(),
  assembling: () => new AssemblingState(),
  ready: () => new ReadyState(),
  delivering: () => new DeliveringState(),
  completed: () => new CompletedState(),
  cancelled: () => new CancelledState(),
};

/** Відновлює обʼєкт-стан зі значення, що зберігається у БД. */
export function stateOf(status: OrderStatus): OrderState {
  const make = STATES[status];
  if (!make) throw new DomainError(`Невідомий статус ${status}`);
  return make();
}

export const STATUS_TITLES: Record<OrderStatus, string> = Object.fromEntries(
  (Object.keys(STATES) as OrderStatus[]).map((s) => [s, STATES[s]().title]),
) as Record<OrderStatus, string>;
