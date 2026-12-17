import { assembleCatalogBouquet } from '../domain/bouquet/BouquetAssembler';
import { BouquetComponent } from '../domain/bouquet/BouquetComponent';
import { CustomBouquetBuilder } from '../domain/bouquet/CustomBouquetBuilder';
import { BouquetProduct, decorateWithOptions } from '../domain/pricing/PricedProduct';
import { CompositionLine, DomainError, round2 } from '../domain/types';
import { BouquetRepository, FlowerRepository, OptionRepository, SettingsRepository } from '../infrastructure/repositories/CatalogRepositories';

/** Позиція кошика, як її надсилає клієнт. Ціни клієнта ніколи не використовуються. */
export type CartLineInput =
  | { kind: 'catalog'; bouquetId: number; quantity: number; optionIds?: number[] }
  | {
      kind: 'custom';
      name?: string;
      note?: string;
      eventCode?: string | null;
      flowers: { flowerId: number; quantity: number }[];
      quantity: number;
      optionIds?: number[];
    };

export interface PricedLine {
  bouquetId: number | null;
  isCustom: boolean;
  name: string;
  description: string | null;
  eventCode: string | null;
  composition: CompositionLine[];
  stems: number;
  basePrice: number;
  options: { id: number; name: string; price: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  summary: string;
}

/**
 * Сервіс ціноутворення: поєднує Composite (вартість складу букета),
 * Builder (авторські букети) і Decorator (опції) в одну позицію кошика.
 */
export class PricingService {
  constructor(
    private readonly bouquets: BouquetRepository,
    private readonly flowers: FlowerRepository,
    private readonly options: OptionRepository,
    private readonly settings: SettingsRepository,
  ) {}

  priceLine(input: CartLineInput): PricedLine {
    const quantity = Math.trunc(Number(input.quantity) || 0);
    let component: BouquetComponent;
    let bouquetId: number | null = null;
    let eventCode: string | null = null;
    let description: string | null = null;

    if (input.kind === 'catalog') {
      const bouquet = this.bouquets.findById(Number(input.bouquetId));
      if (!bouquet || !bouquet.active) throw new DomainError('Букет не знайдено або знято з продажу', 404);
      component = assembleCatalogBouquet(bouquet, (id) => this.flowers.findById(id));
      bouquetId = bouquet.id;
      eventCode = bouquet.eventCode;
      description = bouquet.description;
    } else if (input.kind === 'custom') {
      const builder = new CustomBouquetBuilder((id) => this.flowers.findById(id))
        .withName(input.name)
        .forEvent(input.eventCode)
        .withNote(input.note)
        .withAssemblyFee(this.settings.getNumber('custom_assembly_fee', 150));
      for (const f of input.flowers ?? []) builder.addFlower(Number(f.flowerId), Number(f.quantity));
      component = builder.build();
      eventCode = input.eventCode ?? null;
      description = builder.getDescription();
    } else {
      throw new DomainError('Невідомий тип позиції кошика');
    }

    const optionIds = [...new Set((input.optionIds ?? []).map(Number))];
    const options = this.options.findByIds(optionIds);
    if (options.length !== optionIds.length) throw new DomainError('Одна з вибраних опцій недоступна');
    const kinds = options.map((o) => o.kind).filter((k) => k !== 'extra');
    if (new Set(kinds).size !== kinds.length) throw new DomainError('Можна вибрати лише одну упаковку, одну стрічку та одну листівку');

    const product = decorateWithOptions(new BouquetProduct(component), options);
    const unitPrice = product.getPrice();
    return {
      bouquetId,
      isCustom: input.kind === 'custom',
      name: component.name,
      description,
      eventCode,
      composition: component.flatten(),
      stems: component.countStems(),
      basePrice: component.getPrice(),
      options: product.getOptions(),
      unitPrice,
      quantity,
      lineTotal: round2(unitPrice * quantity),
      summary: product.getDescription(),
    };
  }

  priceCart(lines: CartLineInput[]): { lines: PricedLine[]; subtotal: number } {
    const priced = lines.map((l) => this.priceLine(l));
    return { lines: priced, subtotal: round2(priced.reduce((s, l) => s + l.lineTotal, 0)) };
  }

  /** Ціна каталожного букета без опцій (для вітрини). */
  bouquetPrice(bouquetId: number): number {
    const b = this.bouquets.findById(bouquetId);
    if (!b) return 0;
    return assembleCatalogBouquet(b, (id) => this.flowers.findById(id)).getPrice();
  }
}
