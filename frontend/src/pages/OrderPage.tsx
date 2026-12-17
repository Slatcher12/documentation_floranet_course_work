import { useParams } from 'react-router-dom';
import { api, CARD_TITLES, DELIVERY_TITLES, fmtDate, money, STATUS_TITLES } from '../api/client';
import { Order } from '../api/types';
import { BouquetArt } from '../components/BouquetArt';
import { ErrorBox, Spinner, StatusBadge, useFetch } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FLOW_PICKUP = ['new', 'confirmed', 'assembling', 'ready', 'completed'];
const FLOW_DELIVERY = ['new', 'confirmed', 'assembling', 'ready', 'delivering', 'completed'];

export default function OrderPage() {
  const { id } = useParams();
  const order = useFetch(() => api.get<Order>(`/orders/${id}`), [id]);
  const toast = useToast();
  const { refresh } = useAuth();

  if (order.loading) return <Spinner />;
  if (order.error || !order.data) return <div className="container page"><ErrorBox message={order.error ?? 'Не знайдено'} /></div>;
  const o = order.data;
  const flow = o.deliveryMethod === 'pickup' ? FLOW_PICKUP : FLOW_DELIVERY;
  const idx = flow.indexOf(o.status);

  const cancel = async () => {
    if (!confirm('Скасувати замовлення?')) return;
    try {
      await api.post(`/orders/${o.id}/cancel`);
      toast('Замовлення скасовано');
      order.reload();
      refresh();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div className="container page">
      <div className="row-between">
        <h1>
          Замовлення №{o.id} <StatusBadge status={o.status} />
        </h1>
        {o.canCancel && (
          <button className="btn btn-danger" onClick={cancel}>
            Скасувати
          </button>
        )}
      </div>
      <p className="muted">Оформлено {fmtDate(o.createdAt)}</p>

      {o.status !== 'cancelled' && (
        <div className="timeline">
          {flow.map((s, i) => (
            <div key={s} className={`step ${i <= idx ? 'done' : ''} ${i === idx ? 'current' : ''}`}>
              <div className="step-dot">{i < idx ? '✓' : i + 1}</div>
              <div className="small">{STATUS_TITLES[s]}</div>
            </div>
          ))}
        </div>
      )}

      <div className="checkout">
        <div className="card">
          {o.items.map((it) => (
            <div key={it.id} className="cart-line">
              <BouquetArt stems={it.composition} seed={`oi${it.id}`} size={90} />
              <div className="grow">
                <strong>{it.name}</strong> {it.isCustom && <span className="badge">авторський</span>}
                <div className="muted small">{it.composition.map((c) => `${c.name} × ${c.quantity}`).join(', ')}</div>
                {it.options.length > 0 && <div className="small">🎀 {it.options.map((x) => `${x.name} (+${money(x.price)})`).join(', ')}</div>}
                {it.description && <div className="small">📝 {it.description}</div>}
              </div>
              <div className="muted">× {it.quantity}</div>
              <div className="line-price">{money(it.lineTotal)}</div>
            </div>
          ))}
          <div className="pad">
            <h4>Історія статусів</h4>
            <ul className="history">
              {o.history?.map((h, i) => (
                <li key={i}>
                  <StatusBadge status={h.status} /> <span className="muted small">{fmtDate(h.changedAt)}</span> {h.note && <span className="small">— {h.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <aside className="card pad summary">
          <h3>Деталі</h3>
          <div className="kv"><span>Салон</span><span>{o.salon?.name}<br /><small className="muted">{o.salon?.address}</small></span></div>
          <div className="kv"><span>Отримання</span><span>{DELIVERY_TITLES[o.deliveryMethod]}</span></div>
          {o.deliveryAddress && <div className="kv"><span>Адреса</span><span>{o.deliveryAddress}</span></div>}
          {o.deliveryDate && <div className="kv"><span>Дата</span><span>{o.deliveryDate}</span></div>}
          <div className="kv"><span>Отримувач</span><span>{o.recipientName} {o.recipientPhone}</span></div>
          {o.greetingText && <div className="kv"><span>Листівка</span><span>«{o.greetingText}»</span></div>}
          <hr />
          <div className="kv"><span>Товари</span><span>{money(o.subtotal)}</span></div>
          {o.discount > 0 && <div className="kv accent"><span>Знижка ({CARD_TITLES[o.cardType]})</span><span>−{money(o.discount)}</span></div>}
          {o.bonusUsed > 0 && <div className="kv accent"><span>Бонуси</span><span>−{money(o.bonusUsed)}</span></div>}
          <div className="kv"><span>Доставка</span><span>{o.deliveryCost ? money(o.deliveryCost) : 'безкоштовно'}</span></div>
          <div className="row-between total"><span>Разом</span><span className="price big">{money(o.total)}</span></div>
          {o.bonusEarned > 0 && <div className="alert alert-info">💎 Нараховано {o.bonusEarned} бонусів</div>}
        </aside>
      </div>
    </div>
  );
}
