import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, money } from '../api/client';
import { EventOffer, EventType, Flower, PricedLine, ProductOption } from '../api/types';
import { BouquetArt } from '../components/BouquetArt';
import { OptionPicker } from '../components/OptionPicker';
import { QtyInput, Spinner, useFetch } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

/**
 * Конструктор авторського букета — клієнтська частина патерна Builder:
 * користувач покроково додає квіти, а сервер (CustomBouquetBuilder) перевіряє
 * правила флористики та рахує ціну.
 */
export default function Constructor() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { add } = useCart();
  const flowers = useFetch(() => api.get<Flower[]>('/flowers'));
  const events = useFetch(() => api.get<EventType[]>('/events'));
  const options = useFetch(() => api.get<ProductOption[]>('/options'));

  const [eventCode, setEventCode] = useState<string>(params.get('event') ?? '');
  const [offer, setOffer] = useState<EventOffer | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [name, setName] = useState('Мій авторський букет');
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [line, setLine] = useState<PricedLine | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<EventOffer>(`/events/${eventCode || 'universal'}/offer`).then(setOffer).catch(() => setOffer(null));
  }, [eventCode]);

  const chosen = useMemo(
    () => Object.entries(counts).filter(([, q]) => q > 0).map(([id, q]) => ({ flowerId: Number(id), quantity: q })),
    [counts],
  );

  useEffect(() => {
    if (!chosen.length) {
      setLine(null);
      setError(null);
      return;
    }
    const t = setTimeout(() => {
      api
        .post<{ lines: PricedLine[] }>('/pricing/quote', {
          items: [{ kind: 'custom', name, eventCode: eventCode || null, flowers: chosen, quantity: 1, optionIds: selected }],
        })
        .then((r) => {
          setLine(r.lines[0]);
          setError(null);
        })
        .catch((e) => {
          setLine(null);
          setError(e.message);
        });
    }, 250);
    return () => clearTimeout(t);
  }, [chosen, selected, eventCode, name]);

  if (flowers.loading) return <Spinner />;
  const all = flowers.data ?? [];
  const totalFlowers = chosen.reduce((s, c) => s + (all.find((f) => f.id === c.flowerId)?.kind === 'flower' ? c.quantity : 0), 0);
  const hints = offer?.decor.flowerHints ?? [];
  const recommended = offer ? [offer.packaging.optionCode, offer.greeting.optionCode, ...offer.decor.optionCodes] : [];
  const setQty = (id: number, q: number) => setCounts((c) => ({ ...c, [id]: Math.max(0, q) }));

  const stems = chosen.map((c) => {
    const f = all.find((x) => x.id === c.flowerId)!;
    return { color: f.color, quantity: c.quantity, kind: f.kind, name: f.name };
  });

  const applyHints = () => {
    const next: Record<number, number> = {};
    const hinted = all.filter((f) => hints.includes(f.name));
    hinted.forEach((f, i) => (next[f.id] = f.kind === 'greenery' ? 3 : i === 0 ? (eventCode === 'funeral' ? 6 : 7) : eventCode === 'funeral' ? 2 : 2));
    setCounts(next);
    if (options.data) setSelected(options.data.filter((o) => recommended.includes(o.code) && o.price > 0).map((o) => o.id));
  };

  return (
    <div className="container page">
      <h1>🎨 Конструктор букета</h1>
      <p className="muted">Оберіть подію, додайте квіти та зелень — превʼю і ціна оновлюються миттєво. Флорист збере букет саме так, як ви задумали.</p>

      <div className="constructor">
        <div>
          <div className="card pad">
            <label className="field">
              <span>Подія</span>
              <select value={eventCode} onChange={(e) => setEventCode(e.target.value)}>
                <option value="">Без приводу 🙂</option>
                {events.data?.map((e) => (
                  <option key={e.code} value={e.code}>
                    {e.icon} {e.title}
                  </option>
                ))}
              </select>
            </label>
            {offer && (
              <div className="offer-box">
                <div className="row-between">
                  <strong>💡 {offer.decor.advice}</strong>
                  {hints.length > 0 && (
                    <button className="btn btn-sm btn-outline" onClick={applyHints}>
                      Заповнити за порадою
                    </button>
                  )}
                </div>
                <div className="palette">
                  {offer.decor.palette.map((c) => (
                    <span key={c} className="swatch" style={{ background: c }} title={c} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <h3>Квіти</h3>
          <div className="flower-list">
            {all.filter((f) => f.kind === 'flower').map((f) => (
              <FlowerRow key={f.id} f={f} qty={counts[f.id] ?? 0} onChange={(q) => setQty(f.id, q)} hinted={hints.includes(f.name)} />
            ))}
          </div>
          <h3>Зелень</h3>
          <div className="flower-list">
            {all.filter((f) => f.kind === 'greenery').map((f) => (
              <FlowerRow key={f.id} f={f} qty={counts[f.id] ?? 0} onChange={(q) => setQty(f.id, q)} hinted={hints.includes(f.name)} />
            ))}
          </div>

          <h3>Упаковка та доповнення</h3>
          {options.data && <OptionPicker options={options.data} selected={selected} onChange={setSelected} recommended={recommended} />}
        </div>

        <aside className="constructor-preview card pad">
          <BouquetArt stems={stems.length ? stems : [{ color: '#eeeeee', quantity: 1 }]} seed="constructor" size={300} />
          <label className="field">
            <span>Назва букета</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </label>
          <label className="field">
            <span>Побажання флористу</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Напр.: більше обʼєму, без запаху" />
          </label>
          <div className="row-between">
            <span className="muted">Квітів у букеті</span>
            <strong>{totalFlowers}</strong>
          </div>
          {line && (
            <>
              <div className="row-between">
                <span className="muted">Квіти + робота флориста</span>
                <span>{money(line.basePrice)}</span>
              </div>
              {line.options.map((o) => (
                <div key={o.id} className="row-between small">
                  <span className="muted">{o.name}</span>
                  <span>+{money(o.price)}</span>
                </div>
              ))}
              <div className="row-between total">
                <span>Разом</span>
                <span className="price big">{money(line.lineTotal)}</span>
              </div>
            </>
          )}
          {error && <div className="alert alert-warn">{error}</div>}
          {!chosen.length && <div className="muted small">Додайте квіти, щоб побачити ціну.</div>}
          <button
            className="btn btn-primary btn-lg btn-block"
            disabled={!line}
            onClick={() => {
              add({ kind: 'custom', name, note, eventCode: eventCode || null, flowers: chosen, quantity: 1, optionIds: selected });
              toast('Авторський букет додано до кошика');
              nav('/cart');
            }}
          >
            Додати до кошика
          </button>
        </aside>
      </div>
    </div>
  );
}

function FlowerRow({ f, qty, onChange, hinted }: { f: Flower; qty: number; onChange: (n: number) => void; hinted: boolean }) {
  return (
    <div className={`flower-row ${qty ? 'active' : ''}`}>
      <span className="dot big" style={{ background: f.color }} />
      <div className="grow">
        <div>
          {f.name} {hinted && <span className="rec" title="Рекомендовано для події">★</span>}
        </div>
        <div className="muted small">
          {money(f.price)} / шт · в наявності {f.stock}
        </div>
      </div>
      <QtyInput value={qty} onChange={onChange} min={0} max={Math.min(151, f.stock)} />
    </div>
  );
}
