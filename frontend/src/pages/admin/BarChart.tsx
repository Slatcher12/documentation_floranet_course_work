import { money as fmtMoney } from '../../api/client';

/** Проста горизонтальна стовпчикова діаграма на CSS (без сторонніх бібліотек). */
export function BarChart({ rows, labelKey, valueKey, money }: { rows: Record<string, string | number>[]; labelKey: string; valueKey: string; money?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[valueKey]) || 0));
  if (!rows.length) return <p className="muted">Немає даних за період</p>;
  return (
    <div className="bars">
      {rows.map((r, i) => {
        const v = Number(r[valueKey]) || 0;
        return (
          <div key={i} className="bar-row">
            <span className="bar-label" title={String(r[labelKey])}>
              {String(r[labelKey])}
            </span>
            <div className="bar-track">
              <div className="bar" style={{ width: `${(v / max) * 100}%` }} />
            </div>
            <span className="bar-value">{money ? fmtMoney(v) : v}</span>
          </div>
        );
      })}
    </div>
  );
}
