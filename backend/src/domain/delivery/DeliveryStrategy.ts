import { DeliveryMethod, DomainError } from '../types';

export interface DeliverySettings {
  standardPrice: number;
  expressPrice: number;
  freeDeliveryThreshold: number;
}

export interface DeliveryContext {
  /** Сума товарів після знижок. */
  goodsTotal: number;
  /** Картка клієнта дає безкоштовну доставку (gold). */
  freeDeliveryPerk: boolean;
  settings: DeliverySettings;
}

/**
 * GoF Strategy — різні способи отримання замовлення з різними правилами
 * вартості, вимогами до адреси та орієнтовним часом.
 */
export interface DeliveryStrategy {
  readonly code: DeliveryMethod;
  readonly title: string;
  readonly requiresAddress: boolean;
  readonly etaText: string;
  calculateCost(ctx: DeliveryContext): number;
}

export class PickupStrategy implements DeliveryStrategy {
  readonly code = 'pickup' as const;
  readonly title = 'Самовивіз із салону';
  readonly requiresAddress = false;
  readonly etaText = 'Через 1–2 години після підтвердження';
  calculateCost(): number {
    return 0;
  }
}

export class StandardCourierStrategy implements DeliveryStrategy {
  readonly code = 'standard' as const;
  readonly title = 'Курʼєрська доставка';
  readonly requiresAddress = true;
  readonly etaText = 'Протягом дня, у вибраний інтервал';
  calculateCost({ goodsTotal, freeDeliveryPerk, settings }: DeliveryContext): number {
    if (freeDeliveryPerk || goodsTotal >= settings.freeDeliveryThreshold) return 0;
    return settings.standardPrice;
  }
}

export class ExpressCourierStrategy implements DeliveryStrategy {
  readonly code = 'express' as const;
  readonly title = 'Експрес-доставка (до 90 хв)';
  readonly requiresAddress = true;
  readonly etaText = 'До 90 хвилин';
  calculateCost({ freeDeliveryPerk, settings }: DeliveryContext): number {
    // Експрес завжди платний, але gold-картка покриває його повністю.
    return freeDeliveryPerk ? 0 : settings.expressPrice;
  }
}

/**
 * Factory Method (параметризований): реєстр стратегій доставки.
 * Новий спосіб доставки додається реєстрацією класу — без змін у клієнтському коді (OCP).
 */
export class DeliveryStrategyFactory {
  private static readonly registry = new Map<DeliveryMethod, () => DeliveryStrategy>([
    ['pickup', () => new PickupStrategy()],
    ['standard', () => new StandardCourierStrategy()],
    ['express', () => new ExpressCourierStrategy()],
  ]);

  static create(method: string): DeliveryStrategy {
    const make = this.registry.get(method as DeliveryMethod);
    if (!make) throw new DomainError(`Невідомий спосіб доставки: ${method}`);
    return make();
  }

  static all(): DeliveryStrategy[] {
    return [...this.registry.values()].map((make) => make());
  }
}
