import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, DELIVERY_TITLES, fmtDate, money, STATUS_TITLES } from '../../api/client';
import { Order } from '../../api/types';
import { Empty, Modal, Spinner, StatusBadge, useFetch } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export default function AdminOrders() {
  const [status, setStatus] = useState('');
  const list = useFetch(() => api.get<Order[]>(`/admin/orders${status ? `?status=${status}` : ''}`), [status]);
  const toast = useToast();
  const [view, setView] = useState<Order | null>(null);

  const advance = async (o: Order) => {
    try {
      const updated = await api.post<Order>(`/admin/orders/${o.id}/advance`);
      toast(`№${o.id}: ${STATUS_TITLES[updated.status]} — клієнта сповіщено`);
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };
  const cancel = async (o: Order) => {
    const reason = prompt('Причина скасування', 'Немає можливості виконати');
    if (reason === null) return;
    try {
      await api.post(`/admin/orders/${o.id}/cancel`, { reason });
      toast(`№${o.id} скасовано, квіти повернуто на склад`);
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div>
      <div className="row-between">
        <h2>Замовлення</h2>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Усі статуси</option>
          {Object.entries(STATUS_TITLES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      {list.loading ? (
        <Spinner />
      ) : !list.data?.length ? (
        <Empty>Замовлень немає</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>№</th>
                <th>Дата</th>
                <th>Клієнт</th>
                <th>Склад</th>
                <th>Салон / отримання</th>
                <th>Сума</th>
                <th>Статус</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((o) => (
                <tr key={o.id}>
                  <td>
                    <a href="#" onClick={(e) => (e.preventDefault(), setView(o))}>
                      {o.id}
                    </a>
                  </td>
                  <td className="small">{fmtDate(o.createdAt)}</td>
                  <td>
                    {o.customer?.fullName}
                    <div className="muted small">{o.customer?.phone}</div>
                  </td>
                  <td className="small">{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</td>
                  <td className="small">
                    {o.salon?.name}
                    <div className="muted">{DELIVERY_TITLES[o.deliveryMethod]}</div>
                  </td>
                  <td>{money(o.total)}</td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="actions">
                    {o.nextAction && (
                      <button className="btn btn-sm btn-primary" onClick={() => advance(o)}>
                        {o.nextAction}
                      </button>
                    )}
                    {o.canCancel && (
                      <button className="btn btn-sm btn-ghost" onClick={() => cancel(o)} title="Скасувати">
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view && (
        <Modal title={`Замовлення №${view.id}`} onClose={() => setView(null)}>
          <p>
            <StatusBadge status={view.status} /> {fmtDate(view.createdAt)}
          </p>
          <p>
            <b>Клієнт:</b> {view.customer?.fullName}, {view.customer?.email}, {view.customer?.phone}
          </p>
          <p>
            <b>Отримувач:</b> {view.recipientName} {view.recipientPhone}
          </p>
          {view.deliveryAddress && (
            <p>
              <b>Адреса:</b> {view.deliveryAddress} {view.deliveryDate && `(${view.deliveryDate})`}
            </p>
          )}
          {view.greetingText && (
            <p>
              <b>Листівка:</b> «{view.greetingText}»
            </p>
          )}
          <ul>
            {view.items.map((i) => (
              <li key={i.id}>
                <b>{i.name}</b> × {i.quantity} — {money(i.lineTotal)}
                <div className="small muted">{i.composition.map((c) => `${c.name} × ${c.quantity}`).join(', ')}</div>
                {i.options.length > 0 && <div className="small">🎀 {i.options.map((x) => x.name).join(', ')}</div>}
                {i.description && <div className="small">📝 {i.description}</div>}
              </li>
            ))}
          </ul>
          <p>
            Товари {money(view.subtotal)} · знижка {money(view.discount)} · бонуси {view.bonusUsed} · доставка {money(view.deliveryCost)} ·{' '}
            <b>разом {money(view.total)}</b>
          </p>
          <Link to={`/orders/${view.id}`}>Відкрити сторінку замовлення →</Link>
        </Modal>
      )}
    </div>
  );
}
