import { NavLink, Outlet } from 'react-router-dom';

const LINKS: [string, string][] = [
  ['/admin', '📊 Дашборд'],
  ['/admin/orders', '📦 Замовлення'],
  ['/admin/bouquets', '💐 Букети'],
  ['/admin/flowers', '🌷 Квіти та склад'],
  ['/admin/options', '🎀 Упаковка й опції'],
  ['/admin/salons', '🏪 Салони'],
  ['/admin/customers', '👥 Клієнти'],
  ['/admin/promotions', '📣 Розсилки'],
  ['/admin/reports', '📈 Звіти'],
  ['/admin/settings', '⚙️ Налаштування'],
];

export default function AdminLayout() {
  return (
    <div className="container admin">
      <aside className="admin-nav">
        <div className="admin-title">Адмін-панель</div>
        {LINKS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/admin'}>
            {label}
          </NavLink>
        ))}
      </aside>
      <section className="admin-content">
        <Outlet />
      </section>
    </div>
  );
}
