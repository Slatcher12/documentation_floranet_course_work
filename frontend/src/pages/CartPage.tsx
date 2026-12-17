import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../api/client';
import { DeliveryMethod, DeliveryMethodInfo, EventOffer, Order, PricedLine, Quote, Salon } from '../api/types';
import { BouquetArt } from '../components/BouquetArt';
import { Empty, QtyInput, useFetch } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export default function CartPage() {
  const { lines, setQuantity, remove, clear, toApiItems } = useCart();
  const { user, refresh } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const salons = useFetch(() => api.get<Salon[]>('/salons'));
  const methods = useFetch(() => api.get<DeliveryMethodInfo[]>('/delivery-methods'));

  const [priced, setPriced] = useState<PricedLine[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [greetings, setGreetings] = useState<string[]>([]);
  const [form, setForm] = useState({
    salonId: 0,
    deliveryMethod: 'pickup' as DeliveryMethod,
    deliveryAddress: '',
    deliveryDate: '',
    recipientName: '',
    recipientPhone: '',
    greetingText: '',
    useBonus: 0,
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (salons.data?.length && !form.salonId) set('salonId', salons.data[0].id);
  }, [salons.data, form.salonId]);
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, deliveryAddress: f.deliveryAddress || user.address || '', recipientPhone: f.recipientPhone || user.phone || '' }));
  }, [user]);

  const items = JSON.stringify(toApiItems());
  // Базові ціни позицій (доступно і гостям).
  useEffect(() => {
    if (!lines.length) return setPriced([]);
    api
      .post<{ lines: PricedLine[] }>('/pricing/quote', { items: JSON.parse(items) })
      .then((r) => {
        setPriced(r.lines);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [items, lines.length]);

  // Персональний розрахунок: картка лояльності, бонуси, доставка.
  useEffect(() => {
    if (!user || !lines.length) return setQuote(null);
    const t = setTimeout(() => {
      api
        .post<Quote>('/orders/quote', { items: JSON.parse(items), deliveryMethod: form.deliveryMethod, useBonus: form.useBonus })
        .then((q) => {
          setQuote(q);
          setError(null);
        })
        .catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [items, user, form.deliveryMethod, form.useBonus, lines.length]);

  // Шаблони привітань, рекомендовані для події.
  useEffect(() => {
    api.get<EventOffer>(`/events/${quote?.eventCode ?? 'universal'}/offer`).then((o) => setGreetings(o.greeting.texts)).catch(() => {});
  }, [quote?.eventCode]);

  const method = methods.data?.find((m) => m.code === form.deliveryMethod);

  const submit = async () => {
    setSubmitting(true);
    try {
      const order = await api.post<Order>('/orders', {
        items: JSON.parse(items),
        salonId: form.salonId,
        deliveryMethod: form.deliveryMethod,
        deliveryAddress: method?.requiresAddress ? form.deliveryAddress : null,
        deliveryDate: form.deliveryDate || null,
        recipientName: form.recipientName || null,
        recipientPhone: form.recipientPhone || null,
        greetingText: form.greetingText || null,
        useBonus: quote?.bonusUsed ?? 0,
      });
      clear();
      await refresh();
      toast(`Замовлення №${order.id} оформлено! 💐`);
      nav(`/orders/${order.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!lines.length)
    return (
      <div className="container page">
        <h1>Кошик</h1>
        <Empty>
          Кошик порожній 🌷 <br />
          <Link to="/catalog">Перейти до каталогу</Link> або <Link to="/constructor">зібрати власний букет</Link>
        </Empty>
      </div>
    );

  return (
    <div className="container page">
      <h1>Кошик і оформлення</h1>
      <div className="checkout">
        <div>
          <div className="card">
            {lines.map((l, i) => {
              const p = priced[i];
              return (
                <div key={l.key} className="cart-line">
                  <BouquetArt stems={p?.composition ?? []} seed={l.key} size={90} />
                  <div className="grow">
                    <strong>{p?.name ?? '…'}</strong> {l.kind === 'custom' && <span className="badge">авторський</span>}
                    <div className="muted small">{p?.composition.map((c) => `${c.name} × ${c.quantity}`).join(', ')}</div>
                    {p?.options.length ? <div className="small">🎀 {p.options.map((o) => o.name).join(', ')}</div> : null}
                  </div>
                  <QtyInput value={l.quantity} onChange={(q) => setQuantity(l.key, q)} />
                  <div className="line-price">{p ? money(p.lineTotal) : '…'}</div>
                  <button className="btn-icon" onClick={() => remove(l.key)} title="Видалити">
                    🗑
                  </button>
                </div>
              );
            })}
          </div>

          {!user ? (
            <div className="alert alert-info">
              Щоб оформити замовлення та отримати бонуси, <Link to="/login" state={{ from: '/cart' }}>увійдіть</Link> або{' '}
              <Link to="/register">зареєструйтесь</Link> (+50 вітальних бонусів).
            </div>
          ) : (
            <div className="card pad">
              <h3>Отримання</h3>
              <div className="delivery-options">
                {methods.data?.map((m) => (
                  <label key={m.code} className={`delivery-option ${form.deliveryMethod === m.code ? 'selected' : ''}`}>
                    <input type="radio" name="dm" checked={form.deliveryMethod === m.code} onChange={() => set('deliveryMethod', m.code)} />
                    <strong>{m.title}</strong>
                    <span className="muted small">{m.etaText}</span>
                  </label>
                ))}
              </div>
              <div className="form-grid">
                <label className="field">
                  <span>{form.deliveryMethod === 'pickup' ? 'Салон самовивозу' : 'Салон, що збирає букет'}</span>
                  <select value={form.salonId} onChange={(e) => set('salonId', Number(e.target.value))}>
                    {salons.data?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.address}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Дата</span>
                  <input type="date" value={form.deliveryDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => set('deliveryDate', e.target.value)} />
                </label>
                {method?.requiresAddress && (
                  <label className="field span-2">
                    <span>Адреса доставки *</span>
                    <input value={form.deliveryAddress} onChange={(e) => set('deliveryAddress', e.target.value)} placeholder="Місто, вулиця, будинок, квартира" />
                  </label>
                )}
                <label className="field">
                  <span>Отримувач</span>
                  <input value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} placeholder={user.fullName} />
                </label>
                <label className="field">
                  <span>Телефон отримувача{method?.requiresAddress ? ' *' : ''}</span>
                  <input value={form.recipientPhone} onChange={(e) => set('recipientPhone', e.target.value)} placeholder="+380…" />
                </label>
                <label className="field span-2">
                  <span>Текст листівки</span>
                  <textarea rows={2} value={form.greetingText} onChange={(e) => set('greetingText', e.target.value)} maxLength={300} />
                </label>
                {greetings.length > 0 && (
                  <div className="span-2 chips">
                    {greetings.map((g) => (
                      <button key={g} type="button" className="chip" onClick={() => set('greetingText', g)}>
                        ✍️ {g}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="card pad summary">
          <h3>Підсумок</h3>
          {quote ? (
            <>
              <div className={`mini-card loyalty-${quote.cardType}`}>{quote.cardTitle}</div>
              <Row label="Товари" value={money(quote.subtotal)} />
              {quote.discount > 0 && <Row label="Знижка за карткою" value={`−${money(quote.discount)}`} accent />}
              <Row label={`Доставка (${quote.deliveryTitle})`} value={quote.deliveryCost ? money(quote.deliveryCost) : 'безкоштовно'} />
              {quote.bonusAvailable > 0 && (
                <div className="bonus-box">
                  <div className="row-between small">
                    <span>Списати бонуси (доступно {quote.bonusMaxUsable} з {quote.bonusAvailable})</span>
                    <strong>{quote.bonusUsed}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={quote.bonusMaxUsable}
                    value={Math.min(form.useBonus, quote.bonusMaxUsable)}
                    onChange={(e) => set('useBonus', Number(e.target.value))}
                  />
                </div>
              )}
              {quote.bonusUsed > 0 && <Row label="Оплачено бонусами" value={`−${money(quote.bonusUsed)}`} accent />}
              <div className="row-between total">
                <span>До сплати</span>
                <span className="price big">{money(quote.total)}</span>
              </div>
              <div className="muted small">Після виконання замовлення буде нараховано ≈ {quote.bonusToEarn} бонусів.</div>
            </>
          ) : (
            <Row label="Товари" value={money(priced.reduce((s, p) => s + p.lineTotal, 0))} />
          )}
          {error && <div className="alert alert-error">{error}</div>}
          {user && (
            <button className="btn btn-primary btn-lg btn-block" disabled={submitting || !quote} onClick={submit}>
              {submitting ? 'Оформлюємо…' : 'Оформити замовлення'}
            </button>
          )}
          <p className="muted small">Оплата при отриманні (готівкою або карткою). Ціни перераховуються на сервері.</p>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`row-between ${accent ? 'accent' : ''}`}>
      <span className="muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}
