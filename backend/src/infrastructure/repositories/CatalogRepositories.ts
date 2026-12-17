import { Bouquet, EventType, Flower, ProductOption, Salon } from '../../domain/types';
import { BaseRepository, bool, int } from './BaseRepository';

const mapFlower = (r: any): Flower => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  color: r.color,
  price: r.price,
  stock: r.stock,
  active: bool(r.active),
});

const mapSalon = (r: any): Salon => ({
  id: r.id,
  name: r.name,
  address: r.address,
  phone: r.phone,
  openHours: r.open_hours,
  active: bool(r.active),
});

const mapOption = (r: any): ProductOption => ({
  id: r.id,
  code: r.code,
  kind: r.kind,
  name: r.name,
  price: r.price,
  active: bool(r.active),
});

export class FlowerRepository extends BaseRepository {
  findAll(includeInactive = false): Flower[] {
    const sql = includeInactive
      ? 'SELECT * FROM flowers ORDER BY kind, name'
      : 'SELECT * FROM flowers WHERE active = 1 ORDER BY kind, name';
    return this.db.prepare(sql).all().map(mapFlower);
  }

  findById(id: number): Flower | undefined {
    const r = this.db.prepare('SELECT * FROM flowers WHERE id = ?').get(id);
    return r ? mapFlower(r) : undefined;
  }

  create(f: Omit<Flower, 'id'>): Flower {
    const info = this.db
      .prepare('INSERT INTO flowers (name, kind, color, price, stock, active) VALUES (?, ?, ?, ?, ?, ?)')
      .run(f.name, f.kind, f.color, f.price, f.stock, int(f.active));
    return this.findById(Number(info.lastInsertRowid))!;
  }

  update(id: number, f: Omit<Flower, 'id'>): Flower | undefined {
    this.db
      .prepare('UPDATE flowers SET name = ?, kind = ?, color = ?, price = ?, stock = ?, active = ? WHERE id = ?')
      .run(f.name, f.kind, f.color, f.price, f.stock, int(f.active), id);
    return this.findById(id);
  }

  /** Мʼяке видалення: квітка може бути у складі старих замовлень/букетів. */
  deactivate(id: number): void {
    this.db.prepare('UPDATE flowers SET active = 0 WHERE id = ?').run(id);
  }

  changeStock(id: number, delta: number): void {
    this.db.prepare('UPDATE flowers SET stock = stock + ? WHERE id = ?').run(delta, id);
  }
}

export interface BouquetFilter {
  event?: string;
  search?: string;
  isNew?: boolean;
  includeInactive?: boolean;
}

/** Інтерфейс репозиторію букетів — його реалізують і справжній репозиторій, і Proxy з кешем. */
export interface IBouquetRepository {
  findAll(filter?: BouquetFilter): Bouquet[];
  findById(id: number): Bouquet | undefined;
}

export class BouquetRepository extends BaseRepository implements IBouquetRepository {
  private mapBouquet(r: any): Bouquet {
    const items = this.db
      .prepare(
        `SELECT bi.flower_id, bi.quantity, f.* FROM bouquet_items bi JOIN flowers f ON f.id = bi.flower_id
         WHERE bi.bouquet_id = ? ORDER BY f.kind, bi.quantity DESC`,
      )
      .all(r.id)
      .map((i: any) => ({ flowerId: i.flower_id, quantity: i.quantity, flower: mapFlower(i) }));
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      eventCode: r.event_code,
      workFee: r.work_fee,
      imageUrl: r.image_url,
      isNew: bool(r.is_new),
      active: bool(r.active),
      createdAt: r.created_at,
      items,
    };
  }

  findAll(filter: BouquetFilter = {}): Bouquet[] {
    const where: string[] = [];
    const params: unknown[] = [];
    if (!filter.includeInactive) where.push('active = 1');
    if (filter.event) {
      where.push('(event_code = ? OR event_code IS NULL)');
      params.push(filter.event);
    }
    if (filter.isNew) where.push('is_new = 1');
    if (filter.search) {
      where.push('(lower(name) LIKE ? OR lower(description) LIKE ?)');
      const q = `%${filter.search.toLowerCase()}%`;
      params.push(q, q);
    }
    const sql = `SELECT * FROM bouquets ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY is_new DESC, id DESC`;
    return this.db.prepare(sql).all(...params).map((r) => this.mapBouquet(r));
  }

  findById(id: number): Bouquet | undefined {
    const r = this.db.prepare('SELECT * FROM bouquets WHERE id = ?').get(id);
    return r ? this.mapBouquet(r) : undefined;
  }

  save(
    b: { name: string; description: string | null; eventCode: string | null; workFee: number; imageUrl: string | null; isNew: boolean; active: boolean; items: { flowerId: number; quantity: number }[] },
    id?: number,
  ): Bouquet {
    const tx = this.db.transaction(() => {
      let bouquetId = id;
      if (bouquetId) {
        this.db
          .prepare(
            `UPDATE bouquets SET name = ?, description = ?, event_code = ?, work_fee = ?, image_url = ?, is_new = ?, active = ? WHERE id = ?`,
          )
          .run(b.name, b.description, b.eventCode, b.workFee, b.imageUrl, int(b.isNew), int(b.active), bouquetId);
        this.db.prepare('DELETE FROM bouquet_items WHERE bouquet_id = ?').run(bouquetId);
      } else {
        const info = this.db
          .prepare(
            `INSERT INTO bouquets (name, description, event_code, work_fee, image_url, is_new, active) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(b.name, b.description, b.eventCode, b.workFee, b.imageUrl, int(b.isNew), int(b.active));
        bouquetId = Number(info.lastInsertRowid);
      }
      const ins = this.db.prepare('INSERT INTO bouquet_items (bouquet_id, flower_id, quantity) VALUES (?, ?, ?)');
      for (const it of b.items) ins.run(bouquetId, it.flowerId, it.quantity);
      return bouquetId!;
    });
    return this.findById(tx())!;
  }

  deactivate(id: number): void {
    this.db.prepare('UPDATE bouquets SET active = 0 WHERE id = ?').run(id);
  }
}

export class SalonRepository extends BaseRepository {
  findAll(includeInactive = false): Salon[] {
    const sql = includeInactive ? 'SELECT * FROM salons ORDER BY id' : 'SELECT * FROM salons WHERE active = 1 ORDER BY id';
    return this.db.prepare(sql).all().map(mapSalon);
  }
  findById(id: number): Salon | undefined {
    const r = this.db.prepare('SELECT * FROM salons WHERE id = ?').get(id);
    return r ? mapSalon(r) : undefined;
  }
  create(s: Omit<Salon, 'id'>): Salon {
    const info = this.db
      .prepare('INSERT INTO salons (name, address, phone, open_hours, active) VALUES (?, ?, ?, ?, ?)')
      .run(s.name, s.address, s.phone, s.openHours, int(s.active));
    return this.findById(Number(info.lastInsertRowid))!;
  }
  update(id: number, s: Omit<Salon, 'id'>): Salon | undefined {
    this.db
      .prepare('UPDATE salons SET name = ?, address = ?, phone = ?, open_hours = ?, active = ? WHERE id = ?')
      .run(s.name, s.address, s.phone, s.openHours, int(s.active), id);
    return this.findById(id);
  }
  deactivate(id: number): void {
    this.db.prepare('UPDATE salons SET active = 0 WHERE id = ?').run(id);
  }
}

export class EventRepository extends BaseRepository {
  findAll(): EventType[] {
    return this.db.prepare('SELECT * FROM events ORDER BY rowid').all() as EventType[];
  }
  findByCode(code: string): EventType | undefined {
    return this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventType | undefined;
  }
}

export class OptionRepository extends BaseRepository {
  findAll(includeInactive = false): ProductOption[] {
    const sql = includeInactive
      ? 'SELECT * FROM options ORDER BY kind, price'
      : 'SELECT * FROM options WHERE active = 1 ORDER BY kind, price';
    return this.db.prepare(sql).all().map(mapOption);
  }
  findByIds(ids: number[]): ProductOption[] {
    if (!ids.length) return [];
    const rows = this.db
      .prepare(`SELECT * FROM options WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`)
      .all(...ids);
    return rows.map(mapOption);
  }
  findById(id: number): ProductOption | undefined {
    const r = this.db.prepare('SELECT * FROM options WHERE id = ?').get(id);
    return r ? mapOption(r) : undefined;
  }
  create(o: Omit<ProductOption, 'id'>): ProductOption {
    const info = this.db
      .prepare('INSERT INTO options (code, kind, name, price, active) VALUES (?, ?, ?, ?, ?)')
      .run(o.code, o.kind, o.name, o.price, int(o.active));
    return this.findById(Number(info.lastInsertRowid))!;
  }
  update(id: number, o: Omit<ProductOption, 'id'>): ProductOption | undefined {
    this.db
      .prepare('UPDATE options SET code = ?, kind = ?, name = ?, price = ?, active = ? WHERE id = ?')
      .run(o.code, o.kind, o.name, o.price, int(o.active), id);
    return this.findById(id);
  }
  deactivate(id: number): void {
    this.db.prepare('UPDATE options SET active = 0 WHERE id = ?').run(id);
  }
}

export class SettingsRepository extends BaseRepository {
  getAll(): Record<string, string> {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }
  getNumber(key: string, fallback: number): number {
    const r = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
    const n = r ? Number(r.value) : NaN;
    return Number.isFinite(n) ? n : fallback;
  }
  set(key: string, value: string): void {
    this.db
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }
}
