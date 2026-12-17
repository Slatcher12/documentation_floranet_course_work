import { DomainError } from '../domain/types';
import { Report, ReportParams, ReportResult } from './reports/Report';
import { ALL_REPORTS } from './reports/reports';

export class ReportService {
  private readonly reports = new Map<string, Report<any>>(ALL_REPORTS.map((r) => [r.code, r]));

  list() {
    return [...this.reports.values()].map((r) => ({ code: r.code, title: r.title, description: r.description }));
  }

  run(code: string, params: Partial<ReportParams>): ReportResult {
    const report = this.reports.get(code);
    if (!report) throw new DomainError('Звіт не знайдено', 404);
    return report.generate(params);
  }

  toCsv(result: ReportResult): string {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = result.columns.map((c) => esc(c.title)).join(';');
    const lines = result.rows.map((r) => result.columns.map((c) => esc(r[c.key])).join(';'));
    return '﻿' + [header, ...lines].join('\r\n');
  }
}
