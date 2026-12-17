import { useState } from 'react';
import { api, money, tokenStore } from '../../api/client';
import { ReportResult } from '../../api/types';
import { ErrorBox, Spinner, useFetch } from '../../components/ui';
import { BarChart } from './BarChart';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function AdminReports() {
  const reports = useFetch(() => api.get<{ code: string; title: string; description: string }[]>('/admin/reports'));
  const [code, setCode] = useState('sales-by-day');
  const [from, setFrom] = useState(iso(new Date(Date.now() - 60 * 86_400_000)));
  const [to, setTo] = useState(iso(new Date()));
  const result = useFetch(() => api.get<ReportResult>(`/admin/reports/${code}?from=${from}&to=${to}`), [code, from, to]);

  const fmt = (v: unknown, type?: string) =>
    type === 'money' ? money(Number(v)) : type === 'percent' ? `${v} %` : type === 'number' ? Number(v).toLocaleString('uk-UA') : String(v ?? '—');

  const downloadCsv = async () => {
    const res = await fetch(`/api/admin/reports/${code}?from=${from}&to=${to}&format=csv`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${code}_${from}_${to}.csv`;
    a.click();
  };

  return (
    <div>
      <h2>Звіти</h2>
      <div className="chips">
        {reports.data?.map((r) => (
          <button key={r.code} className={`chip ${code === r.code ? 'active' : ''}`} onClick={() => setCode(r.code)}>
            {r.title}
          </button>
        ))}
      </div>
      <div className="filters">
        <label>
          З <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          По <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn btn-outline" onClick={downloadCsv}>
          ⬇ CSV (Excel)
        </button>
      </div>
      {result.error && <ErrorBox message={result.error} />}
      {result.loading || !result.data ? (
        <Spinner />
      ) : (
        <>
          <p className="muted">{result.data.description}</p>
          <div className="kpis">
            {result.data.summary.map((s) => (
              <div key={s.label} className="kpi">
                <span>{s.label}</span>
                <b>{s.value}</b>
              </div>
            ))}
          </div>
          <div className="dash-grid">
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    {result.data.columns.map((c) => (
                      <th key={c.key}>{c.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.data.rows.map((r, i) => (
                    <tr key={i}>
                      {result.data!.columns.map((c) => (
                        <td key={c.key}>{fmt(r[c.key], c.type)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.data.chart && (
              <div className="card pad">
                <BarChart
                  rows={result.data.rows}
                  labelKey={result.data.chart.labelKey}
                  valueKey={result.data.chart.valueKey}
                  money={result.data.columns.find((c) => c.key === result.data!.chart!.valueKey)?.type === 'money'}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
