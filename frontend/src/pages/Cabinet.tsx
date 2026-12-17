import { FormEvent, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { api, DELIVERY_TITLES, fmtDate, money } from '../api/client';
import { Notification, Order } from '../api/types';
import { Empty, Spinner, StatusBadge, useFetch } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export default function Cabinet() {
  const { user, unread } = useAuth();
  return (
    <div className="container page">
      <h1>Особистий кабінет</h1>
      <p className="muted">Вітаємо, {user?.fullName}!</p>
      <div className="tabs">
        <NavLink end to="/cabinet">Огляд</NavLink>
        <NavLink to="/cabinet/orders">Мої замовлення</NavLink>
        <NavLink to="/cabinet/notifications">Сповіщення {unread > 0 && <span className="counter inline">{unread}</span>}</NavLink>
        <NavLink to="/cabinet/profile">Профіль</NavLink>
      </div>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="orders" element={<Orders />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<Profile />} />
      </Routes>
    </div>
  );
}

function Overview() {
  const { user, card } = useAuth();
  const orders = useFetch(() => api.get<Order[]>('/orders'));
  if (!user || !card) return <Spinner />;
  const active = orders.data?.filter((o) => !['completed', 'cancelled'].includes(o.status)) ?? [];
  return (
    <div className="overview">
      <div className={`loyalty-card big loyalty-${card.type}`}>
        <div className="row-between">
          <div className="loyalty-title">{card.title}</div>
          <div className="loyalty-no">№ {String(user.id).padStart(6, '0')}</div>
        </div>
        <div className="loyalty-balance">
          {user.bonusBalance} <small>бонусів</small>
        </div>
        <ul>
          {card.perks.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        {card.goldProgress !== null && (
          <div className="progress-wrap">
            <div className="small">
              До Gold-картки: {money(user.totalSpent)} з {money(card.goldThreshold)}
            </div>
            <div className="progress">
              <div style={{ width: `${card.goldProgress * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      <div className="card pad">
        <h3>Активні замовлення</h3>
        {orders.loading ? <Spinner /> : active.length ? active.map((o) => <OrderRow key={o.id} order={o} />) : <Empty>Активних замовлень немає. <Link to="/catalog">До каталогу →</Link></Empty>}
        <div className="stats-row">
          <div><b>{orders.data?.length ?? 0}</b><span className="muted small">замовлень</span></div>
          <div><b>{money(user.totalSpent)}</b><span className="muted small">витрачено</span></div>
          <div><b>{orders.data?.reduce((s, o) => s + o.bonusEarned, 0) ?? 0}</b><span className="muted small">бонусів отримано</span></div>
        </div>
      </div>
    </div>
  );
}

function OrderRow({ order }: { order: Order }) {
  return (
    <Link to={`/orders/${order.id}`} className="order-row">
      <div>
        <strong>№{order.id}</strong> <span className="muted small">{fmtDate(order.createdAt)}</span>
        <div className="small muted">
          {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')} · {DELIVERY_TITLES[order.deliveryMethod]}
        </div>
      </div>
      <div className="right">
        <StatusBadge status={order.status} />
        <div>
          <strong>{money(order.total)}</strong>
        </div>
      </div>
    </Link>
  );
}

function Orders() {
  const orders = useFetch(() => api.get<Order[]>('/orders'));
  const { add } = useCart();
  const toast = useToast();
  if (orders.loading) return <Spinner />;
  if (!orders.data?.length) return <Empty>Ви ще нічого не замовляли 🌷</Empty>;

  const repeat = (o: Order) => {
    for (const it of o.items) {
      if (it.isCustom)
        add({ kind: 'custom', name: it.name, eventCode: o.eventCode, flowers: it.composition.map((c) => ({ flowerId: c.flowerId, quantity: c.quantity })), quantity: it.quantity, optionIds: it.options.map((x) => x.id) });
      else if (it.bouquetId) add({ kind: 'catalog', bouquetId: it.bouquetId, quantity: it.quantity, optionIds: it.options.map((x) => x.id) });
    }
    toast('Позиції замовлення додано до кошика');
  };

  return (
    <div className="card">
      {orders.data.map((o) => (
        <div key={o.id} className="order-row-wrap">
          <OrderRow order={o} />
          <button className="btn btn-sm btn-ghost" onClick={() => repeat(o)} title="Повторити замовлення">
            🔁 Повторити
          </button>
        </div>
      ))}
    </div>
  );
}

function Notifications() {
  const list = useFetch(() => api.get<Notification[]>('/me/notifications'));
  const { refresh } = useAuth();
  const icons: Record<string, string> = { order: '📦', bonus: '💎', news: '🌷', promo: '🏷️' };

  const readAll = async () => {
    await api.post('/me/notifications/read-all');
    await list.reload();
    refresh();
  };
  const read = async (n: Notification) => {
    if (n.isRead) return;
    await api.post(`/me/notifications/${n.id}/read`);
    list.setData((d) => d?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) ?? null);
    refresh();
  };

  if (list.loading) return <Spinner />;
  return (
    <div className="card">
      <div className="row-between pad">
        <span className="muted">Сповіщення про замовлення, новинки, бонуси та акції</span>
        <button className="btn btn-sm btn-outline" onClick={readAll}>
          Позначити всі прочитаними
        </button>
      </div>
      {list.data?.length ? (
        list.data.map((n) => (
          <div key={n.id} className={`notification ${n.isRead ? '' : 'unread'}`} onClick={() => read(n)}>
            <span className="n-icon">{icons[n.type] ?? '🔔'}</span>
            <div className="grow">
              <strong>{n.title}</strong>
              <div>{n.message}</div>
            </div>
            <span className="muted small">{fmtDate(n.createdAt)}</span>
          </div>
        ))
      ) : (
        <Empty>Сповіщень поки немає</Empty>
      )}
    </div>
  );
}

function Profile() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', phone: '', address: '', notifyEmail: true, notifySms: false });
  useEffect(() => {
    if (user)
      setForm({ fullName: user.fullName, phone: user.phone ?? '', address: user.address ?? '', notifyEmail: user.notifyEmail, notifySms: user.notifySms });
  }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/me', { ...form, phone: form.phone || null, address: form.address || null });
      await refresh();
      toast('Профіль збережено');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <form className="card pad form-grid narrow-form" onSubmit={submit}>
      <label className="field span-2">
        <span>Імʼя та прізвище</span>
        <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={2} />
      </label>
      <label className="field">
        <span>E-mail</span>
        <input value={user?.email ?? ''} disabled />
      </label>
      <label className="field">
        <span>Телефон</span>
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <label className="field span-2">
        <span>Адреса доставки за замовчуванням</span>
        <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </label>
      <div className="span-2">
        <div className="muted small">Канали сповіщень (у кабінеті — завжди):</div>
        <label className="checkbox">
          <input type="checkbox" checked={form.notifyEmail} onChange={(e) => setForm({ ...form, notifyEmail: e.target.checked })} /> E-mail
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={form.notifySms} onChange={(e) => setForm({ ...form, notifySms: e.target.checked })} /> SMS
        </label>
      </div>
      <button className="btn btn-primary">Зберегти</button>
    </form>
  );
}
