import { STATUS_TITLES } from '../../domain/order/states/OrderState';
import { OrderStatus } from '../../domain/types';
import { money, Report, ReportParams } from './Report';

const sum = (rows: Record<string, unknown>[], key: string) => rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);

/** Продажі по днях за період. */
export class SalesByDayReport extends Report<{ day: string; orders: number; revenue: number; avg_check: number }> {
  readonly code = 'sales-by-day';
  readonly title = 'Продажі по днях';
  readonly description = 'Кількість замовлень, виручка та середній чек за кожен день періоду (без скасованих).';
  readonly columns = [
    { key: 'day', title: 'Дата' },
    { key: 'orders', title: 'Замовлень', type: 'number' as const },
    { key: 'revenue', title: 'Виручка', type: 'money' as const },
    { key: 'avg_check', title: 'Середній чек', type: 'money' as const },
  ];
  readonly chart = { labelKey: 'day', valueKey: 'revenue' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT date(o.created_at) AS day, COUNT(*) AS orders, ROUND(SUM(o.total), 2) AS revenue, ROUND(AVG(o.total), 2) AS avg_check
         FROM orders o WHERE ${this.paidOrdersInPeriod} GROUP BY day ORDER BY day`,
      )
      .all(p) as any[];
  }

  protected summarize(rows: Record<string, unknown>[]) {
    const orders = sum(rows, 'orders');
    const revenue = sum(rows, 'revenue');
    return [
      { label: 'Усього замовлень', value: String(orders) },
      { label: 'Виручка', value: money(revenue) },
      { label: 'Середній чек', value: money(orders ? revenue / orders : 0) },
    ];
  }
}

/** Найпопулярніші букети. */
export class TopBouquetsReport extends Report {
  readonly code = 'top-bouquets';
  readonly title = 'Топ букетів';
  readonly description = 'Букети, відсортовані за кількістю проданих одиниць (авторські букети згруповано окремо).';
  readonly columns = [
    { key: 'name', title: 'Букет' },
    { key: 'units', title: 'Продано, шт', type: 'number' as const },
    { key: 'revenue', title: 'Виручка', type: 'money' as const },
    { key: 'share', title: 'Частка виручки', type: 'percent' as const },
  ];
  readonly chart = { labelKey: 'name', valueKey: 'units' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT CASE WHEN oi.is_custom = 1 THEN 'Авторські букети (конструктор)' ELSE oi.name END AS name,
                SUM(oi.quantity) AS units, ROUND(SUM(oi.line_total), 2) AS revenue
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE ${this.paidOrdersInPeriod}
         GROUP BY 1 ORDER BY units DESC, revenue DESC LIMIT 15`,
      )
      .all(p) as Record<string, unknown>[];
  }

  protected transform(raw: Record<string, unknown>[]) {
    const total = sum(raw, 'revenue') || 1;
    return raw.map((r) => ({ ...r, share: Math.round((Number(r.revenue) / total) * 1000) / 10 }));
  }

  protected summarize(rows: Record<string, unknown>[]) {
    return [
      { label: 'Позицій у звіті', value: String(rows.length) },
      { label: 'Продано букетів', value: String(sum(rows, 'units')) },
      { label: 'Лідер продажів', value: String(rows[0]?.name ?? '—') },
    ];
  }
}

/** Продажі за подіями (весілля, ДН, Валентина, похорон…). */
export class SalesByEventReport extends Report {
  readonly code = 'sales-by-event';
  readonly title = 'Продажі за подіями';
  readonly description = 'Розподіл замовлень і виручки за подіями, до яких купували квіти.';
  readonly columns = [
    { key: 'event', title: 'Подія' },
    { key: 'orders', title: 'Замовлень', type: 'number' as const },
    { key: 'revenue', title: 'Виручка', type: 'money' as const },
    { key: 'discounts', title: 'Знижки', type: 'money' as const },
  ];
  readonly chart = { labelKey: 'event', valueKey: 'revenue' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT COALESCE(e.title, 'Без події') AS event, COUNT(*) AS orders,
                ROUND(SUM(o.total), 2) AS revenue, ROUND(SUM(o.discount), 2) AS discounts
         FROM orders o LEFT JOIN events e ON e.code = o.event_code
         WHERE ${this.paidOrdersInPeriod} GROUP BY 1 ORDER BY revenue DESC`,
      )
      .all(p) as Record<string, unknown>[];
  }

  protected summarize(rows: Record<string, unknown>[]) {
    return [
      { label: 'Виручка', value: money(sum(rows, 'revenue')) },
      { label: 'Надано знижок', value: money(sum(rows, 'discounts')) },
    ];
  }
}

/** Ефективність салонів мережі. */
export class SalonPerformanceReport extends Report {
  readonly code = 'salon-performance';
  readonly title = 'Ефективність салонів';
  readonly description = 'Замовлення, виручка та частка доставок для кожного салону мережі.';
  readonly columns = [
    { key: 'salon', title: 'Салон' },
    { key: 'orders', title: 'Замовлень', type: 'number' as const },
    { key: 'revenue', title: 'Виручка', type: 'money' as const },
    { key: 'delivery_share', title: 'Частка доставок', type: 'percent' as const },
    { key: 'cancelled', title: 'Скасовано', type: 'number' as const },
  ];
  readonly chart = { labelKey: 'salon', valueKey: 'revenue' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT s.name AS salon,
                SUM(CASE WHEN o.status <> 'cancelled' THEN 1 ELSE 0 END) AS orders,
                ROUND(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total ELSE 0 END), 2) AS revenue,
                ROUND(100.0 * SUM(CASE WHEN o.status <> 'cancelled' AND o.delivery_method <> 'pickup' THEN 1 ELSE 0 END)
                      / MAX(1, SUM(CASE WHEN o.status <> 'cancelled' THEN 1 ELSE 0 END)), 1) AS delivery_share,
                SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
         FROM salons s LEFT JOIN orders o ON o.salon_id = s.id AND date(o.created_at) BETWEEN date(@from) AND date(@to)
         GROUP BY s.id ORDER BY revenue DESC`,
      )
      .all(p) as Record<string, unknown>[];
  }

  protected summarize(rows: Record<string, unknown>[]) {
    return [
      { label: 'Салонів', value: String(rows.length) },
      { label: 'Виручка мережі', value: money(sum(rows, 'revenue')) },
      { label: 'Скасувань', value: String(sum(rows, 'cancelled')) },
    ];
  }
}

/** Клієнти та програма лояльності. */
export class LoyaltyReport extends Report {
  readonly code = 'loyalty';
  readonly title = 'Програма лояльності';
  readonly description = 'Розподіл клієнтів за типами карток, їхні витрати та бонуси.';
  readonly columns = [
    { key: 'card', title: 'Картка' },
    { key: 'customers', title: 'Клієнтів', type: 'number' as const },
    { key: 'orders', title: 'Замовлень за період', type: 'number' as const },
    { key: 'revenue', title: 'Виручка за період', type: 'money' as const },
    { key: 'bonus_balance', title: 'Бонусів на рахунках', type: 'number' as const },
  ];
  readonly chart = { labelKey: 'card', valueKey: 'revenue' };

  private static readonly TITLES: Record<string, string> = { bonus: 'Бонусна', gold: 'Gold', social: 'Соціальна' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT u.card_type AS card, COUNT(DISTINCT u.id) AS customers,
                COALESCE((SELECT COUNT(*) FROM orders o JOIN users u2 ON u2.id = o.user_id
                          WHERE u2.card_type = u.card_type AND ${this.paidOrdersInPeriod}), 0) AS orders,
                COALESCE((SELECT ROUND(SUM(o.total), 2) FROM orders o JOIN users u2 ON u2.id = o.user_id
                          WHERE u2.card_type = u.card_type AND ${this.paidOrdersInPeriod}), 0) AS revenue,
                SUM(u.bonus_balance) AS bonus_balance
         FROM users u WHERE u.role = 'customer' GROUP BY u.card_type ORDER BY revenue DESC`,
      )
      .all(p) as Record<string, unknown>[];
  }

  protected transform(raw: Record<string, unknown>[]) {
    return raw.map((r) => ({ ...r, card: LoyaltyReport.TITLES[String(r.card)] ?? r.card }));
  }

  protected summarize(rows: Record<string, unknown>[]) {
    return [
      { label: 'Клієнтів', value: String(sum(rows, 'customers')) },
      { label: 'Зобовʼязання (бонуси)', value: money(sum(rows, 'bonus_balance')) },
    ];
  }
}

/** Статуси замовлень (операційний звіт). */
export class OrderStatusReport extends Report {
  readonly code = 'order-status';
  readonly title = 'Статуси замовлень';
  readonly description = 'Скільки замовлень перебуває у кожному статусі (за датою створення у періоді).';
  readonly columns = [
    { key: 'status', title: 'Статус' },
    { key: 'orders', title: 'Замовлень', type: 'number' as const },
    { key: 'amount', title: 'Сума', type: 'money' as const },
  ];
  readonly chart = { labelKey: 'status', valueKey: 'orders' };

  protected query(p: ReportParams) {
    return this.db
      .prepare(
        `SELECT o.status, COUNT(*) AS orders, ROUND(SUM(o.total), 2) AS amount FROM orders o
         WHERE date(o.created_at) BETWEEN date(@from) AND date(@to) GROUP BY o.status`,
      )
      .all(p) as Record<string, unknown>[];
  }

  protected transform(raw: Record<string, unknown>[]) {
    return raw.map((r) => ({ ...r, status: STATUS_TITLES[r.status as OrderStatus] ?? r.status }));
  }
}

export const ALL_REPORTS: Report<any>[] = [
  new SalesByDayReport(),
  new TopBouquetsReport(),
  new SalesByEventReport(),
  new SalonPerformanceReport(),
  new LoyaltyReport(),
  new OrderStatusReport(),
];
