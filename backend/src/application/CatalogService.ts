import { assembleCatalogBouquet } from '../domain/bouquet/BouquetAssembler';
import { EventBus } from '../domain/events/EventBus';
import { getEventOffer } from '../domain/offers/eventOffers';
import { Bouquet, DomainError } from '../domain/types';
import {
  BouquetFilter,
  BouquetRepository,
  EventRepository,
  FlowerRepository,
  OptionRepository,
} from '../infrastructure/repositories/CatalogRepositories';

export interface BouquetInput {
  name: string;
  description: string | null;
  eventCode: string | null;
  workFee: number;
  imageUrl: string | null;
  isNew: boolean;
  active: boolean;
  items: { flowerId: number; quantity: number }[];
}

/**
 * Сервіс каталогу: букети з ціною, рекомендації до подій і редагування каталогу.
 * Зміни публікуються в EventBus (`bouquet.created` розсилає клієнтам новинку).
 */
export class CatalogService {
  constructor(
    private readonly bouquets: BouquetRepository,
    private readonly flowers: FlowerRepository,
    private readonly events: EventRepository,
    private readonly options: OptionRepository,
    private readonly bus: EventBus = EventBus.getInstance(),
  ) {}

  private withPrice(b: Bouquet): Bouquet & { price: number; available: boolean } {
    const price = assembleCatalogBouquet(b, (id) => this.flowers.findById(id)).getPrice();
    const available = b.items.every((i) => (i.flower?.stock ?? 0) >= i.quantity && (i.flower?.active ?? false));
    return { ...b, price, available };
  }

  list(filter: BouquetFilter & { minPrice?: number; maxPrice?: number; sort?: string }) {
    let result = this.bouquets.findAll({
      event: filter.event,
      search: filter.search,
      isNew: filter.isNew,
      includeInactive: filter.includeInactive,
    }).map((b) => this.withPrice(b));
    if (filter.minPrice != null) result = result.filter((b) => b.price >= filter.minPrice!);
    if (filter.maxPrice != null) result = result.filter((b) => b.price <= filter.maxPrice!);
    if (filter.sort === 'price_asc') result.sort((a, b) => a.price - b.price);
    if (filter.sort === 'price_desc') result.sort((a, b) => b.price - a.price);
    return result;
  }

  get(id: number) {
    const b = this.bouquets.findById(id);
    if (!b) throw new DomainError('Букет не знайдено', 404);
    return this.withPrice(b);
  }

  /** Рекомендації до події з прив'язкою до реальних опцій і квітів у БД. */
  eventOffer(eventCode: string) {
    const event = this.events.findByCode(eventCode);
    const { packaging, greeting, decor } = getEventOffer(eventCode);
    const options = this.options.findAll();
    const byCode = (code: string) => options.find((o) => o.code === code) ?? null;
    const flowers = this.flowers.findAll();
    return {
      event: event ?? null,
      packaging: { ...packaging, option: byCode(packaging.optionCode) },
      greeting: { ...greeting, option: byCode(greeting.optionCode) },
      decor: {
        ...decor,
        options: decor.optionCodes.map(byCode).filter(Boolean),
        flowers: flowers.filter((f) => decor.flowerHints.includes(f.name)),
      },
    };
  }

  saveBouquet(input: BouquetInput, id?: number) {
    if (!input.items.length) throw new DomainError('Додайте до букета хоча б одну квітку');
    for (const it of input.items)
      if (!this.flowers.findById(it.flowerId)) throw new DomainError(`Квітку #${it.flowerId} не знайдено`);
    if (id && !this.bouquets.findById(id)) throw new DomainError('Букет не знайдено', 404);
    const saved = this.bouquets.save(input, id);
    this.bus.publish(id ? { type: 'catalog.changed' } : { type: 'bouquet.created', bouquet: saved });
    return this.withPrice(saved);
  }

  deactivateBouquet(id: number): void {
    this.bouquets.deactivate(id);
    this.bus.publish({ type: 'catalog.changed' });
  }
}
