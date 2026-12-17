import type BetterSqlite3 from 'better-sqlite3';
import { STATUS_TITLES } from '../../domain/order/states/OrderState';
import { OrderStatus } from '../../domain/types';

export interface ReportParams {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface ReportColumn {
  key: string;
  title: string;
  type?: 'text' | 'number' | 'money' | 'percent';
}

type Row = Record<string, unknown>;

/** Опис звіту: метадані + функція, що повертає рядки та підсумки. */
export interface ReportDefinition {
  code: string;
  title: string;
  description: string;
  columns: ReportColumn[];
  chart?: { labelKey: string; valueKey: string };
  build(db: BetterSqlite3.Database, p: ReportParams): { rows: Row[]; summary: { label: string; value: string }[] };
}

export const money = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 2 })} грн`;
const sum = (rows: Row[], key: string) => rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);

/** Спільна умова для "оплачених" замовлень у періоді. */
const PAID_IN_PERIOD = `o.status <> 'cancelled' AND date(o.created_at) BETWEEN date(@from) AND date(@to)`;

const salesByDay: ReportDefinition = {
  code: 'sales-by-day',
  title: 'Продажі по днях',
  description: 'Кількість замовлень, виручка та середній чек за кожен день періоду (без скасованих).',
  columns: [
    { key: 'day', title: 'Дата' },
    { key: 'orders', title: 'Замовлень', type: 'number' },
    { key: 'revenue', title: 'Виручка', type: 'money' },
    { key: 'avg_check', title: 'Середній чек', type: 'money' },
  ],
  chart: { labelKey: 'day', valueKey: 'revenue' },
  build(db, p) {
    const rows = db
      .prepare(
        `SELECT date(o.created_at) AS day, COUNT(*) AS orders, ROUND(SUM(o.total), 2) AS revenue, ROUND(AVG(o.total), 2) AS avg_check
         FROM orders o WHERE ${PAID_IN_PERIOD} GROUP BY day ORDER BY day`,
      )
      .all(p) as Row[];
    const orders = sum(rows, 'orders');
    const revenue = sum(rows, 'revenue');
    return {
      rows,
      summary: [
        { label: 'Усього замовлень', value: String(orders) },
        { label: 'Виручка', value: money(revenue) },
        { label: 'Середній чек', value: money(orders ? revenue / orders : 0) },
      ],
    };
  },
};

const topBouquets: ReportDefinition = {
  code: 'top-bouquets',
  title: 'Топ букетів',
  description: 'Букети, відсортовані за кількістю проданих одиниць (авторські букети згруповано окремо).',
  columns: [
    { key: 'name', title: 'Букет' },
    { key: 'units', title: 'Продано, шт', type: 'number' },
    { key: 'revenue', title: 'Виручка', type: 'money' },
    { key: 'share', title: 'Частка виручки', type: 'percent' },
  ],
  chart: { labelKey: 'name', valueKey: 'units' },
  build(db, p) {
    const raw = db
      .prepare(
        `SELECT CASE WHEN oi.is_custom = 1 THEN 'Авторські букети (конструктор)' ELSE oi.name END AS name,
                SUM(oi.quantity) AS units, ROUND(SUM(oi.line_total), 2) AS revenue
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE ${PAID_IN_PERIOD}
         GROUP BY 1 ORDER BY units DESC, revenue DESC LIMIT 15`,
      )
      .all(p) as Row[];
    const total = sum(raw, 'revenue') || 1;
    const rows: Row[] = raw.map((r) => ({ ...r, share: Math.round((Number(r.revenue) / total) * 1000) / 10 }));
    return {
      rows,
      summary: [
        { label: 'Позицій у звіті', value: String(rows.length) },
        { label: 'Продано букетів', value: String(sum(rows, 'units')) },
        { label: 'Лідер продажів', value: String(rows[0]?.name ?? '—') },
      ],
    };
  },
};

const salesByEvent: ReportDefinition = {
  code: 'sales-by-event',
  title: 'Продажі за подіями',
  description: 'Розподіл замовлень і виручки за подіями, до яких купували квіти.',
  columns: [
    { key: 'event', title: 'Подія' },
    { key: 'orders', title: 'Замовлень', type: 'number' },
    { key: 'revenue', title: 'Виручка', type: 'money' },
    { key: 'discounts', title: 'Знижки', type: 'money' },
  ],
  chart: { labelKey: 'event', valueKey: 'revenue' },
  build(db, p) {
    const rows = db
      .prepare(
        `SELECT COALESCE(e.title, 'Без події') AS event, COUNT(*) AS orders,
                ROUND(SUM(o.total), 2) AS revenue, ROUND(SUM(o.discount), 2) AS discounts
         FROM orders o LEFT JOIN events e ON e.code = o.event_code
         WHERE ${PAID_IN_PERIOD} GROUP BY 1 ORDER BY revenue DESC`,
      )
      .all(p) as Row[];
    return {
      rows,
      summary: [
        { label: 'Виручка', value: money(sum(rows, 'revenue')) },
        { label: 'Надано знижок', value: money(sum(rows, 'discounts')) },
      ],
    };
  },
};

const salonPerformance: ReportDefinition = {
  code: 'salon-performance',
  title: 'Ефективність салонів',
  description: 'Замовлення, виручка та частка доставок для кожного салону мережі.',
  columns: [
    { key: 'salon', title: 'Салон' },
    { key: 'orders', title: 'Замовлень', type: 'number' },
    { key: 'revenue', title: 'Виручка', type: 'money' },
    { key: 'delivery_share', title: 'Частка доставок', type: 'percent' },
    { key: 'cancelled', title: 'Скасовано', type: 'number' },
  ],
  chart: { labelKey: 'salon', valueKey: 'revenue' },
  build(db, p) {
    const rows = db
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
      .all(p) as Row[];
    return {
      rows,
      summary: [
        { label: 'Салонів', value: String(rows.length) },
        { label: 'Виручка мережі', value: money(sum(rows, 'revenue')) },
        { label: 'Скасувань', value: String(sum(rows, 'cancelled')) },
      ],
    };
  },
};

const CARD_TITLES: Record<string, string> = { bonus: 'Бонусна', gold: 'Gold', social: 'Соціальна' };

const loyalty: ReportDefinition = {
  code: 'loyalty',
  title: 'Програма лояльності',
  description: 'Розподіл клієнтів за типами карток, їхні витрати та бонуси.',
  columns: [
    { key: 'card', title: 'Картка' },
    { key: 'customers', title: 'Клієнтів', type: 'number' },
    { key: 'orders', title: 'Замовлень за період', type: 'number' },
    { key: 'revenue', title: 'Виручка за період', type: 'money' },
    { key: 'bonus_balance', title: 'Бонусів на рахунках', type: 'number' },
  ],
  chart: { labelKey: 'card', valueKey: 'revenue' },
  build(db, p) {
    const raw = db
      .prepare(
        `SELECT u.card_type AS card, COUNT(DISTINCT u.id) AS customers,
                COALESCE((SELECT COUNT(*) FROM orders o JOIN users u2 ON u2.id = o.user_id
                          WHERE u2.card_type = u.card_type AND ${PAID_IN_PERIOD}), 0) AS orders,
                COALESCE((SELECT ROUND(SUM(o.total), 2) FROM orders o JOIN users u2 ON u2.id = o.user_id
                          WHERE u2.card_type = u.card_type AND ${PAID_IN_PERIOD}), 0) AS revenue,
                SUM(u.bonus_balance) AS bonus_balance
         FROM users u WHERE u.role = 'customer' GROUP BY u.card_type ORDER BY revenue DESC`,
      )
      .all(p) as Row[];
    const rows = raw.map((r) => ({ ...r, card: CARD_TITLES[String(r.card)] ?? r.card }));
    return {
      rows,
      summary: [
        { label: 'Клієнтів', value: String(sum(rows, 'customers')) },
        { label: 'Зобовʼязання (бонуси)', value: money(sum(rows, 'bonus_balance')) },
      ],
    };
  },
};

const orderStatus: ReportDefinition = {
  code: 'order-status',
  title: 'Статуси замовлень',
  description: 'Скільки замовлень перебуває у кожному статусі (за датою створення у періоді).',
  columns: [
    { key: 'status', title: 'Статус' },
    { key: 'orders', title: 'Замовлень', type: 'number' },
    { key: 'amount', title: 'Сума', type: 'money' },
  ],
  chart: { labelKey: 'status', valueKey: 'orders' },
  build(db, p) {
    const raw = db
      .prepare(
        `SELECT o.status, COUNT(*) AS orders, ROUND(SUM(o.total), 2) AS amount FROM orders o
         WHERE date(o.created_at) BETWEEN date(@from) AND date(@to) GROUP BY o.status`,
      )
      .all(p) as Row[];
    return { rows: raw.map((r) => ({ ...r, status: STATUS_TITLES[r.status as OrderStatus] ?? r.status })), summary: [] };
  },
};

export const ALL_REPORTS: ReportDefinition[] = [salesByDay, topBouquets, salesByEvent, salonPerformance, loyalty, orderStatus];
