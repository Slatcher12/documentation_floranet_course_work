import { ProductOption, round2 } from '../types';
import { BouquetComponent } from '../bouquet/BouquetComponent';

/**
 * GoF Decorator — динамічне "обгортання" букета додатковими опціями
 * (упаковка, стрічка, листівка, топпер тощо) без розмноження підкласів
 * на кшталт `BouquetWithBoxAndRibbonAndCard`.
 *
 * Кожен декоратор додає свою вартість і опис, делегуючи решту
 * обгорнутому обʼєкту. Порядок і кількість обгорток довільні.
 */
export interface PricedProduct {
  getPrice(): number;
  getDescription(): string;
  /** Застосовані опції (для збереження у замовленні). */
  getOptions(): { id: number; name: string; price: number }[];
}

/** Базовий компонент: "голий" букет (Composite) без опцій. */
export class BouquetProduct implements PricedProduct {
  constructor(private readonly bouquet: BouquetComponent) {}

  getPrice(): number {
    return this.bouquet.getPrice();
  }

  getDescription(): string {
    return this.bouquet.name;
  }

  getOptions(): { id: number; name: string; price: number }[] {
    return [];
  }
}

/** Абстрактний декоратор. */
export abstract class ProductDecorator implements PricedProduct {
  protected constructor(protected readonly wrapped: PricedProduct, protected readonly option: ProductOption) {}

  getPrice(): number {
    return round2(this.wrapped.getPrice() + this.extraPrice());
  }

  getDescription(): string {
    return `${this.wrapped.getDescription()} + ${this.label()}`;
  }

  getOptions(): { id: number; name: string; price: number }[] {
    return [...this.wrapped.getOptions(), { id: this.option.id, name: this.option.name, price: this.extraPrice() }];
  }

  protected extraPrice(): number {
    return this.option.price;
  }

  protected abstract label(): string;
}

export class PackagingDecorator extends ProductDecorator {
  constructor(wrapped: PricedProduct, option: ProductOption) {
    super(wrapped, option);
  }
  protected label(): string {
    return `упаковка «${this.option.name}»`;
  }
}

export class RibbonDecorator extends ProductDecorator {
  constructor(wrapped: PricedProduct, option: ProductOption) {
    super(wrapped, option);
  }
  protected label(): string {
    return `стрічка «${this.option.name}»`;
  }
}

export class GreetingCardDecorator extends ProductDecorator {
  constructor(wrapped: PricedProduct, option: ProductOption) {
    super(wrapped, option);
  }
  protected label(): string {
    return `листівка «${this.option.name}»`;
  }
}

export class ExtraDecorator extends ProductDecorator {
  constructor(wrapped: PricedProduct, option: ProductOption) {
    super(wrapped, option);
  }
  protected label(): string {
    return this.option.name;
  }
}

/** Обгортає продукт усіма вибраними опціями у правильному порядку. */
export function decorateWithOptions(base: PricedProduct, options: ProductOption[]): PricedProduct {
  const order: Record<ProductOption['kind'], number> = { packaging: 0, ribbon: 1, card: 2, extra: 3 };
  return [...options]
    .sort((a, b) => order[a.kind] - order[b.kind])
    .reduce<PricedProduct>((product, opt) => {
      switch (opt.kind) {
        case 'packaging':
          return new PackagingDecorator(product, opt);
        case 'ribbon':
          return new RibbonDecorator(product, opt);
        case 'card':
          return new GreetingCardDecorator(product, opt);
        default:
          return new ExtraDecorator(product, opt);
      }
    }, base);
}
