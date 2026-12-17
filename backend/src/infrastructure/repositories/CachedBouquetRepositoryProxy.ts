import { Bouquet } from '../../domain/types';
import { BouquetFilter, IBouquetRepository } from './CatalogRepositories';

/**
 * GoF Proxy (кешуючий замісник).
 *
 * Каталог букетів — найчастіше запитуваний ресурс: кожен запит потребує
 * JOIN зі складом букета. Proxy має той самий інтерфейс, що й справжній
 * репозиторій, тому підміняється прозоро для сервісів. Кеш скидається
 * за TTL або явно — при подіях `catalog.changed` (Observer).
 */
export class CachedBouquetRepositoryProxy implements IBouquetRepository {
  private readonly listCache = new Map<string, { at: number; data: Bouquet[] }>();
  private readonly itemCache = new Map<number, { at: number; data: Bouquet | undefined }>();
  public hits = 0;
  public misses = 0;

  constructor(private readonly real: IBouquetRepository, private readonly ttlMs: number) {}

  findAll(filter: BouquetFilter = {}): Bouquet[] {
    const key = JSON.stringify(filter);
    const cached = this.listCache.get(key);
    if (cached && Date.now() - cached.at < this.ttlMs) {
      this.hits++;
      return cached.data;
    }
    this.misses++;
    const data = this.real.findAll(filter);
    this.listCache.set(key, { at: Date.now(), data });
    return data;
  }

  findById(id: number): Bouquet | undefined {
    const cached = this.itemCache.get(id);
    if (cached && Date.now() - cached.at < this.ttlMs) {
      this.hits++;
      return cached.data;
    }
    this.misses++;
    const data = this.real.findById(id);
    this.itemCache.set(id, { at: Date.now(), data });
    return data;
  }

  invalidate(): void {
    this.listCache.clear();
    this.itemCache.clear();
  }
}
