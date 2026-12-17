import { CardType, DomainError, round2 } from '../types';

/**
 * GoF Strategy — політика лояльності, що залежить від типу картки клієнта.
 *
 *  - bonus  — базова картка: кешбек бонусами 5 %, без знижки;
 *  - gold   — знижка 10 %, кешбек 3 %, БЕЗКОШТОВНА доставка;
 *  - social — соціальна: знижка 15 % на траурні та 7 % на інші букети, кешбек 2 %.
 */
export interface LoyaltyCard {
  readonly type: CardType;
  readonly title: string;
  readonly perks: string[];
  /** Знижка у гривнях для суми товарів. */
  calculateDiscount(goodsSubtotal: number, eventCode: string | null): number;
  /** Скільки бонусів нарахувати за сплачену суму. */
  calculateBonus(paidForGoods: number): number;
  hasFreeDelivery(): boolean;
}

export abstract class BaseLoyaltyCard implements LoyaltyCard {
  abstract readonly type: CardType;
  abstract readonly title: string;
  abstract readonly perks: string[];
  protected abstract readonly bonusRate: number;

  calculateDiscount(_subtotal: number, _eventCode: string | null): number {
    return 0;
  }

  calculateBonus(paidForGoods: number): number {
    return Math.floor(Math.max(0, paidForGoods) * this.bonusRate);
  }

  hasFreeDelivery(): boolean {
    return false;
  }
}

export class BonusCard extends BaseLoyaltyCard {
  readonly type = 'bonus' as const;
  readonly title = 'Бонусна картка';
  readonly perks = ['5 % від суми повертається бонусами', '1 бонус = 1 грн', 'Оплата бонусами до 30 % замовлення'];
  protected readonly bonusRate = 0.05;
}

export class GoldCard extends BaseLoyaltyCard {
  readonly type = 'gold' as const;
  readonly title = 'Gold-картка';
  readonly perks = ['Знижка 10 % на все', 'Безкоштовна доставка (навіть експрес)', '3 % кешбек бонусами'];
  protected readonly bonusRate = 0.03;

  calculateDiscount(subtotal: number): number {
    return round2(subtotal * 0.1);
  }

  hasFreeDelivery(): boolean {
    return true;
  }
}

export class SocialCard extends BaseLoyaltyCard {
  readonly type = 'social' as const;
  readonly title = 'Соціальна картка';
  readonly perks = ['Знижка 7 % на всі букети', 'Знижка 15 % на траурні композиції', '2 % кешбек бонусами'];
  protected readonly bonusRate = 0.02;

  calculateDiscount(subtotal: number, eventCode: string | null): number {
    return round2(subtotal * (eventCode === 'funeral' ? 0.15 : 0.07));
  }
}

/**
 * GoF Factory Method — створення картки за її типом, збереженим у БД.
 * Клієнти (фасад замовлень, кабінет) не знають про конкретні класи карток.
 */
export class LoyaltyCardFactory {
  private static readonly creators: Record<CardType, () => LoyaltyCard> = {
    bonus: () => new BonusCard(),
    gold: () => new GoldCard(),
    social: () => new SocialCard(),
  };

  static create(type: CardType | string): LoyaltyCard {
    const creator = this.creators[type as CardType];
    if (!creator) throw new DomainError(`Невідомий тип картки: ${type}`);
    return creator();
  }

  static all(): LoyaltyCard[] {
    return (Object.keys(this.creators) as CardType[]).map((t) => this.create(t));
  }
}

/** Максимальна частка замовлення, яку можна оплатити бонусами. */
export const MAX_BONUS_SHARE = 0.3;
/** Сума покупок, після якої бонусна картка автоматично стає gold. */
export const GOLD_UPGRADE_THRESHOLD = 10_000;
