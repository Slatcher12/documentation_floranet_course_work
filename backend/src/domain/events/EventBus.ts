import { DomainEvent, DomainEventType, EventOf } from './DomainEvents';

export type Listener<T extends DomainEventType> = (event: EventOf<T>) => void;

/** Спостерігач, що підписується на кілька типів подій. */
export interface EventSubscriber {
  subscribe(bus: EventBus): void;
}

/**
 * GoF Observer (Subject) + Singleton.
 *
 * Сервіси публікують доменні події (створено замовлення, змінено статус,
 * додано новий букет…), не знаючи, хто на них реагує. Спостерігачі —
 * сповіщення, нарахування бонусів, інвалідація кешу каталогу — підписуються
 * незалежно. Це знижує звʼязність (GRASP Low Coupling / Indirection).
 */
export class EventBus {
  private static instance: EventBus | null = null;
  private readonly listeners = new Map<DomainEventType, Set<Listener<any>>>();

  private constructor() {}

  static getInstance(): EventBus {
    if (!EventBus.instance) EventBus.instance = new EventBus();
    return EventBus.instance;
  }

  /** Лише для тестів. */
  static reset(): void {
    EventBus.instance = null;
  }

  on<T extends DomainEventType>(type: T, listener: Listener<T>): () => void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
    return () => this.listeners.get(type)?.delete(listener);
  }

  register(subscriber: EventSubscriber): this {
    subscriber.subscribe(this);
    return this;
  }

  publish(event: DomainEvent): void {
    for (const listener of this.listeners.get(event.type) ?? []) {
      try {
        listener(event as never);
      } catch (err) {
        // Помилка одного спостерігача не повинна ламати бізнес-операцію.
        console.error(`[EventBus] listener for ${event.type} failed:`, err);
      }
    }
  }

  listenerCount(type: DomainEventType): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}
