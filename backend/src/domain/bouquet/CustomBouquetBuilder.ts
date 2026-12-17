import { DomainError, Flower } from '../types';
import { Arrangement, FlowerStem } from './BouquetComponent';

/**
 * GoF Builder — покрокове складання авторського букета "на замовлення".
 *
 * Конструктор на фронтенді надсилає набір квітів, зелені та побажання;
 * білдер перевіряє правила флористики (мінімум/максимум стебел, наявність
 * хоча б однієї квітки, непарна кількість для святкових букетів і парна —
 * для траурних) і повертає готовий Composite (`Arrangement`).
 */
export class CustomBouquetBuilder {
  static readonly MIN_STEMS = 3;
  static readonly MAX_STEMS = 151;

  private name = 'Авторський букет';
  private readonly stems = new Map<number, { flower: Flower; qty: number }>();
  private assemblyFee = 0;
  private eventCode: string | null = null;
  private note: string | null = null;

  constructor(private readonly flowerLookup: (id: number) => Flower | undefined) {}

  withName(name: string | undefined | null): this {
    if (name && name.trim()) this.name = name.trim().slice(0, 80);
    return this;
  }

  forEvent(eventCode: string | null | undefined): this {
    this.eventCode = eventCode ?? null;
    return this;
  }

  withAssemblyFee(fee: number): this {
    this.assemblyFee = fee;
    return this;
  }

  withNote(note: string | null | undefined): this {
    this.note = note?.trim() || null;
    return this;
  }

  addFlower(flowerId: number, quantity: number): this {
    const flower = this.flowerLookup(flowerId);
    if (!flower || !flower.active) throw new DomainError(`Квітку #${flowerId} не знайдено`);
    if (!Number.isInteger(quantity) || quantity <= 0) throw new DomainError('Некоректна кількість стебел');
    const prev = this.stems.get(flowerId);
    this.stems.set(flowerId, { flower, qty: (prev?.qty ?? 0) + quantity });
    return this;
  }

  getDescription(): string | null {
    return this.note;
  }

  build(): Arrangement {
    const lines = [...this.stems.values()];
    const flowersOnly = lines.filter((l) => l.flower.kind === 'flower');
    if (flowersOnly.length === 0) throw new DomainError('Букет має містити хоча б одну квітку');

    const totalFlowers = flowersOnly.reduce((s, l) => s + l.qty, 0);
    const totalStems = lines.reduce((s, l) => s + l.qty, 0);
    if (totalStems < CustomBouquetBuilder.MIN_STEMS)
      throw new DomainError(`Мінімум ${CustomBouquetBuilder.MIN_STEMS} стебла у букеті`);
    if (totalStems > CustomBouquetBuilder.MAX_STEMS)
      throw new DomainError(`Максимум ${CustomBouquetBuilder.MAX_STEMS} стебел у букеті`);

    // Українська флористична традиція: парна кількість квітів — лише для траурних букетів.
    const isFuneral = this.eventCode === 'funeral';
    if (isFuneral && totalFlowers % 2 !== 0)
      throw new DomainError('Траурний букет має містити парну кількість квітів');
    if (!isFuneral && totalFlowers % 2 === 0 && totalFlowers < 15)
      throw new DomainError('Святковий букет (до 15 квітів) має містити непарну кількість квітів');

    const root = new Arrangement(this.name, this.assemblyFee);
    const main = new Arrangement('Квіти');
    const greenery = new Arrangement('Зелень');
    for (const { flower, qty } of lines) {
      const leaf = new FlowerStem(flower.id, flower.name, flower.color, flower.price, qty);
      (flower.kind === 'flower' ? main : greenery).add(leaf);
    }
    root.add(main);
    if (greenery.getChildren().length) root.add(greenery);
    return root;
  }
}
