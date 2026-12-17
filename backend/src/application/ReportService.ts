import { DomainError } from '../domain/types';
import { Database } from '../infrastructure/db/Database';
import { ALL_REPORTS, ReportColumn, ReportDefinition, ReportParams } from './reports/reports';

export interface ReportResult {
  code: string;
  title: string;
  description: string;
  params: ReportParams;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  summary: { label: string; value: string }[];
  /** Колонки для стовпчикової діаграми на фронтенді. */
  chart?: { labelKey: string; valueKey: string };
  generatedAt: string;
}

export class ReportService {
  private readonly reports = new Map<string, ReportDefinition>(ALL_REPORTS.map((r) => [r.code, r]));

  list() {
    return [...this.reports.values()].map((r) => ({ code: r.code, title: r.title, description: r.description }));
  }

  run(code: string, input: Partial<ReportParams>): ReportResult {
    const report = this.reports.get(code);
    if (!report) throw new DomainError('Звіт не знайдено', 404);
    const params = this.period(input);
    const { rows, summary } = report.build(Database.getInstance().connection, params);
    return {
      code: report.code,
      title: report.title,
      description: report.description,
      params,
      columns: report.columns,
      rows,
      summary,
      chart: report.chart,
      generatedAt: new Date().toISOString(),
    };
  }

  /** Період за замовчуванням — останні 30 днів. */
  private period(input: Partial<ReportParams>): ReportParams {
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const today = new Date();
    const p = { from: input.from || fmt(new Date(today.getTime() - 30 * 86_400_000)), to: input.to || fmt(today) };
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(p.from) || !re.test(p.to)) throw new DomainError('Дати мають бути у форматі YYYY-MM-DD');
    if (p.from > p.to) throw new DomainError('Початок періоду пізніший за кінець');
    return p;
  }

  toCsv(result: ReportResult): string {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = result.columns.map((c) => esc(c.title)).join(';');
    const lines = result.rows.map((r) => result.columns.map((c) => esc(r[c.key])).join(';'));
    return '﻿' + [header, ...lines].join('\r\n');
  }
}
