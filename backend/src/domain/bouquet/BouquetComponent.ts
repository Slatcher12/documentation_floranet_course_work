import { CompositionLine, round2 } from '../types';

/**
 * GoF Composite.
 *
 * Букет — це дерево: листки (окремі стебла квітів / зелені) і вузли
 * (композиції, що можуть містити інші композиції, напр. бутоньєрка всередині
 * весільного набору). Клієнтський код (ціноутворення, перевірка складу,
 * генерація превʼю) працює з усіма елементами однаково через `BouquetComponent`.
 */
export interface BouquetComponent {
  readonly name: string;
  getPrice(): number;
  /** Кількість стебел у компоненті (для підказок флористу і звітів). */
  countStems(): number;
  /** Плаский список "квітка × кількість" — потрібен для резервування складу. */
  flatten(): CompositionLine[];
}

/** Листок: N стебел однієї квітки. */
export class FlowerStem implements BouquetComponent {
  constructor(
    public readonly flowerId: number,
    public readonly name: string,
    public readonly color: string,
    public readonly unitPrice: number,
    public readonly quantity: number,
  ) {
    if (quantity <= 0) throw new Error('Кількість стебел має бути додатною');
  }

  getPrice(): number {
    return round2(this.unitPrice * this.quantity);
  }

  countStems(): number {
    return this.quantity;
  }

  flatten(): CompositionLine[] {
    return [
      {
        flowerId: this.flowerId,
        name: this.name,
        color: this.color,
        quantity: this.quantity,
        unitPrice: this.unitPrice,
      },
    ];
  }
}

/** Вузол: композиція (букет) з власною вартістю роботи флориста. */
export class Arrangement implements BouquetComponent {
  private readonly children: BouquetComponent[] = [];

  constructor(public readonly name: string, public readonly workFee = 0) {}

  add(component: BouquetComponent): this {
    this.children.push(component);
    return this;
  }

  remove(component: BouquetComponent): this {
    const i = this.children.indexOf(component);
    if (i >= 0) this.children.splice(i, 1);
    return this;
  }

  getChildren(): readonly BouquetComponent[] {
    return this.children;
  }

  getPrice(): number {
    return round2(this.children.reduce((sum, c) => sum + c.getPrice(), this.workFee));
  }

  countStems(): number {
    return this.children.reduce((sum, c) => sum + c.countStems(), 0);
  }

  flatten(): CompositionLine[] {
    const merged = new Map<number, CompositionLine>();
    for (const line of this.children.flatMap((c) => c.flatten())) {
      const existing = merged.get(line.flowerId);
      if (existing) existing.quantity += line.quantity;
      else merged.set(line.flowerId, { ...line });
    }
    return [...merged.values()];
  }
}
