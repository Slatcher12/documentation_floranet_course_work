import type BetterSqlite3 from 'better-sqlite3';
import { DomainError } from '../../domain/types';
import { Database } from '../../infrastructure/db/Database';

export interface ReportParams {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface ReportColumn {
  key: string;
  title: string;
  type?: 'text' | 'number' | 'money' | 'percent';
}

export interface ReportResult {
  code: string;
  title: string;
  description: string;
  params: ReportParams;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  summary: { label: string; value: string }[];
  /** Колонка для простої стовпчикової діаграми на фронтенді. */
  chart?: { labelKey: string; valueKey: string };
  generatedAt: string;
}

/**
 * GoF Template Method — загальний алгоритм побудови звіту:
 *
 *   generate() = normalizeParams → validate → query → transform → summarize → assemble
 *
 * Підкласи перевизначають лише "кроки" (`query`, `transform`, `summarize`, метадані),
 * а послідовність, валідація періоду та формат результату фіксовані в базовому класі.
 */
export abstract class Report<Raw = Record<string, unknown>> {
  abstract readonly code: string;
  abstract readonly title: string;
  abstract readonly description: string;
  abstract readonly columns: ReportColumn[];
  readonly chart?: { labelKey: string; valueKey: string };

  protected get db(): BetterSqlite3.Database {
    return Database.getInstance().connection;
  }

  /** Шаблонний метод — final за задумом (не перевизначається). */
  generate(input: Partial<ReportParams>): ReportResult {
    const params = this.normalizeParams(input);
    this.validate(params);
    const raw = this.query(params);
    const rows = this.transform(raw);
    return {
      code: this.code,
      title: this.title,
      description: this.description,
      params,
      columns: this.columns,
      rows,
      summary: this.summarize(rows, params),
      chart: this.chart,
      generatedAt: new Date().toISOString(),
    };
  }

  protected normalizeParams(input: Partial<ReportParams>): ReportParams {
    const today = new Date();
    const monthAgo = new Date(today.getTime() - 30 * 86_400_000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    return { from: input.from || fmt(monthAgo), to: input.to || fmt(today) };
  }

  protected validate(p: ReportParams): void {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(p.from) || !re.test(p.to)) throw new DomainError('Дати мають бути у форматі YYYY-MM-DD');
    if (p.from > p.to) throw new DomainError('Початок періоду пізніший за кінець');
  }

  /** Крок 1 (абстрактний): вибірка даних. */
  protected abstract query(p: ReportParams): Raw[];

  /** Крок 2 (hook): перетворення рядків; за замовчуванням — без змін. */
  protected transform(raw: Raw[]): Record<string, unknown>[] {
    return raw as unknown as Record<string, unknown>[];
  }

  /** Крок 3 (hook): підсумки звіту. */
  protected summarize(_rows: Record<string, unknown>[], _p: ReportParams): { label: string; value: string }[] {
    return [];
  }

  /** Спільний фрагмент WHERE для "оплачених" замовлень у періоді. */
  protected readonly paidOrdersInPeriod = `o.status <> 'cancelled' AND date(o.created_at) BETWEEN date(@from) AND date(@to)`;
}

export const money = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 2 })} грн`;
