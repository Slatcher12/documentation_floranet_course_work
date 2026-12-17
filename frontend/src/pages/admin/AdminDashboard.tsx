import { Link } from 'react-router-dom';
import { api, money, STATUS_TITLES } from '../../api/client';
import { Flower, ReportResult } from '../../api/types';
import { BarChart } from './BarChart';
import { Spinner, useFetch } from '../../components/ui';

interface Stats {
  today: { orders: number; revenue: number };
  month: { orders: number; revenue: number };
  byStatus: Record<string, number>;
  customers: number;
  lowStock: Flower[];
  catalogCache: { hits: number; misses: number };
}

export default function AdminDashboard() {
  const stats = useFetch(() => api.get<Stats>('/admin/stats'));
  const sales = useFetch(() => api.get<ReportResult>('/admin/reports/sales-by-day'));
  if (stats.loading || !stats.data) return <Spinner />;
  const s = stats.data;
  const active = ['new', 'confirmed', 'assembling', 'ready', 'delivering'].reduce((sum, k) => sum + (s.byStatus[k] ?? 0), 0);

  return (
    <div>
      <h2>Дашборд</h2>
      <div className="kpis">
        <div className="kpi"><span>Сьогодні замовлень</span><b>{s.today.orders}</b><small>{money(s.today.revenue)}</small></div>
        <div className="kpi"><span>За 30 днів</span><b>{money(s.month.revenue)}</b><small>{s.month.orders} замовлень</small></div>
        <div className="kpi"><span>В роботі</span><b>{active}</b><small><Link to="/admin/orders">керувати →</Link></small></div>
        <div className="kpi"><span>Клієнтів</span><b>{s.customers}</b><small>кеш каталогу: {s.catalogCache.hits} hit / {s.catalogCache.misses} miss</small></div>
      </div>

      <div className="dash-grid">
        <div className="card pad">
          <h3>Виручка за 30 днів</h3>
          {sales.data ? <BarChart rows={sales.data.rows} labelKey="day" valueKey="revenue" money /> : <Spinner />}
        </div>
        <div className="card pad">
          <h3>Замовлення за статусами</h3>
          {Object.entries(STATUS_TITLES).map(([k, v]) => (
            <div key={k} className="row-between">
              <span className={`badge status-${k}`}>{v}</span>
              <b>{s.byStatus[k] ?? 0}</b>
            </div>
          ))}
          <h3 style={{ marginTop: 20 }}>Закінчуються на складі</h3>
          {s.lowStock.length ? (
            s.lowStock.map((f) => (
              <div key={f.id} className="row-between">
                <span>{f.name}</span>
                <b className="text-danger">{f.stock} шт</b>
              </div>
            ))
          ) : (
            <p className="muted small">Усіх квітів достатньо 👍</p>
          )}
        </div>
      </div>
    </div>
  );
}
