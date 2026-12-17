import { CompositionLine, Order, OrderItem, OrderStatus } from '../../domain/types';
import { BaseRepository } from './BaseRepository';

export interface NewOrderItem {
  bouquetId: number | null;
  isCustom: boolean;
  name: string;
  description: string | null;
  composition: CompositionLine[];
  options: { id: number; name: string; price: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type NewOrder = Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'items' | 'history' | 'bonusEarned'> & {
  items: NewOrderItem[];
};

export interface OrderFilter {
  userId?: number;
  status?: string;
  limit?: number;
}

export class OrderRepository extends BaseRepository {
  private mapItem(r: any): OrderItem {
    return {
      id: r.id,
      orderId: r.order_id,
      bouquetId: r.bouquet_id,
      isCustom: r.is_custom === 1,
      name: r.name,
      description: r.description,
      composition: JSON.parse(r.composition_json),
      options: JSON.parse(r.options_json),
      unitPrice: r.unit_price,
      quantity: r.quantity,
      lineTotal: r.line_total,
    };
  }

  private mapOrder(r: any, withDetails: boolean): Order {
    const order: Order = {
      id: r.id,
      userId: r.user_id,
      salonId: r.salon_id,
      status: r.status,
      eventCode: r.event_code,
      deliveryMethod: r.delivery_method,
      deliveryAddress: r.delivery_address,
      deliveryDate: r.delivery_date,
      recipientName: r.recipient_name,
      recipientPhone: r.recipient_phone,
      greetingText: r.greeting_text,
      cardType: r.card_type,
      subtotal: r.subtotal,
      discount: r.discount,
      bonusUsed: r.bonus_used,
      deliveryCost: r.delivery_cost,
      total: r.total,
      bonusEarned: r.bonus_earned,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      items: this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(r.id).map((i) => this.mapItem(i)),
    };
    if (r.salon_name) {
      order.salon = { id: r.salon_id, name: r.salon_name, address: r.salon_address, phone: r.salon_phone, openHours: null, active: true };
    }
    if (r.customer_name) {
      order.customer = { id: r.user_id, fullName: r.customer_name, email: r.customer_email, phone: r.customer_phone };
    }
    if (withDetails) {
      order.history = this.db
        .prepare('SELECT status, note, changed_at AS changedAt FROM order_status_history WHERE order_id = ? ORDER BY id')
        .all(r.id) as Order['history'];
    }
    return order;
  }

  private readonly baseSelect = `
    SELECT o.*, s.name AS salon_name, s.address AS salon_address, s.phone AS salon_phone,
           u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
    FROM orders o
    JOIN salons s ON s.id = o.salon_id
    JOIN users  u ON u.id = o.user_id`;

  findById(id: number): Order | undefined {
    const r = this.db.prepare(`${this.baseSelect} WHERE o.id = ?`).get(id);
    return r ? this.mapOrder(r, true) : undefined;
  }

  findAll(filter: OrderFilter = {}): Order[] {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.userId) {
      where.push('o.user_id = ?');
      params.push(filter.userId);
    }
    if (filter.status) {
      where.push('o.status = ?');
      params.push(filter.status);
    }
    const sql = `${this.baseSelect} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY o.id DESC LIMIT ?`;
    return this.db.prepare(sql).all(...params, filter.limit ?? 500).map((r) => this.mapOrder(r, false));
  }

  create(o: NewOrder): Order {
    const info = this.db
      .prepare(
        `INSERT INTO orders (user_id, salon_id, status, event_code, delivery_method, delivery_address, delivery_date,
           recipient_name, recipient_phone, greeting_text, card_type, subtotal, discount, bonus_used, delivery_cost, total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        o.userId, o.salonId, o.status, o.eventCode, o.deliveryMethod, o.deliveryAddress, o.deliveryDate,
        o.recipientName, o.recipientPhone, o.greetingText, o.cardType, o.subtotal, o.discount, o.bonusUsed,
        o.deliveryCost, o.total,
      );
    const orderId = Number(info.lastInsertRowid);
    const ins = this.db.prepare(
      `INSERT INTO order_items (order_id, bouquet_id, is_custom, name, description, composition_json, options_json, unit_price, quantity, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const it of o.items)
      ins.run(
        orderId, it.bouquetId, it.isCustom ? 1 : 0, it.name, it.description, JSON.stringify(it.composition),
        JSON.stringify(it.options), it.unitPrice, it.quantity, it.lineTotal,
      );
    this.addHistory(orderId, o.status, 'Замовлення оформлено');
    return this.findById(orderId)!;
  }

  updateStatus(id: number, status: OrderStatus, note: string | null): void {
    this.db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, id);
    this.addHistory(id, status, note);
  }

  setBonusEarned(id: number, amount: number): void {
    this.db.prepare('UPDATE orders SET bonus_earned = ? WHERE id = ?').run(amount, id);
  }

  private addHistory(orderId: number, status: OrderStatus, note: string | null): void {
    this.db.prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)').run(orderId, status, note);
  }

  countByStatus(): Record<string, number> {
    const rows = this.db.prepare('SELECT status, COUNT(*) AS c FROM orders GROUP BY status').all() as { status: string; c: number }[];
    return Object.fromEntries(rows.map((r) => [r.status, r.c]));
  }

  revenueSummary(): { today: { orders: number; revenue: number }; month: { orders: number; revenue: number } } {
    const q = (where: string) =>
      this.db
        .prepare(`SELECT COUNT(*) AS orders, COALESCE(ROUND(SUM(total), 2), 0) AS revenue FROM orders WHERE status <> 'cancelled' AND ${where}`)
        .get() as { orders: number; revenue: number };
    return { today: q(`date(created_at) = date('now')`), month: q(`created_at >= date('now', '-30 days')`) };
  }
}
