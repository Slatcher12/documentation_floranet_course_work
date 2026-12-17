import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../api/client';
import { Bouquet, EventOffer, ProductOption, PricedLine } from '../api/types';
import { BouquetArt } from '../components/BouquetArt';
import { ErrorBox, QtyInput, Spinner, useFetch } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { OptionPicker } from '../components/OptionPicker';

export default function BouquetPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { add } = useCart();
  const bouquet = useFetch(() => api.get<Bouquet>(`/bouquets/${id}`), [id]);
  const options = useFetch(() => api.get<ProductOption[]>('/options'));
  const [offer, setOffer] = useState<EventOffer | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [qty, setQty] = useState(1);
  const [line, setLine] = useState<PricedLine | null>(null);

  useEffect(() => {
    const code = bouquet.data?.eventCode ?? 'universal';
    api.get<EventOffer>(`/events/${code}/offer`).then(setOffer).catch(() => setOffer(null));
  }, [bouquet.data?.eventCode]);

  // Живий розрахунок ціни на сервері (Composite + Decorator).
  useEffect(() => {
    if (!bouquet.data) return;
    api
      .post<{ lines: PricedLine[] }>('/pricing/quote', { items: [{ kind: 'catalog', bouquetId: bouquet.data.id, quantity: qty, optionIds: selected }] })
      .then((r) => setLine(r.lines[0]))
      .catch(() => setLine(null));
  }, [bouquet.data, selected, qty]);

  if (bouquet.loading) return <Spinner />;
  if (bouquet.error || !bouquet.data) return <div className="container page"><ErrorBox message={bouquet.error ?? 'Не знайдено'} /></div>;
  const b = bouquet.data;
  const stems = b.items.map((i) => ({ color: i.flower?.color ?? '#ccc', quantity: i.quantity, kind: i.flower?.kind, name: i.flower?.name }));
  const recommended = offer ? [offer.packaging.optionCode, offer.greeting.optionCode, ...offer.decor.optionCodes] : [];

  const applyRecommended = () => {
    if (!options.data) return;
    setSelected(options.data.filter((o) => recommended.includes(o.code) && o.price > 0).map((o) => o.id));
  };

  return (
    <div className="container page">
      <Link to="/catalog" className="muted">
        ← До каталогу
      </Link>
      <div className="product">
        <div className="product-art">
          {b.imageUrl ? <img src={b.imageUrl} alt={b.name} /> : <BouquetArt stems={stems} seed={`b${b.id}`} size={380} />}
        </div>
        <div>
          {b.isNew && <span className="badge badge-new">Новинка</span>}
          <h1>{b.name}</h1>
          <p className="lead">{b.description}</p>

          <h4>Склад букета</h4>
          <ul className="composition">
            {b.items.map((i) => (
              <li key={i.flowerId}>
                <span className="dot" style={{ background: i.flower?.color }} />
                {i.flower?.name} × {i.quantity}
                <span className="muted small">{money((i.flower?.price ?? 0) * i.quantity)}</span>
              </li>
            ))}
            <li>
              <span className="dot" style={{ background: '#ddd' }} />
              Робота флориста <span className="muted small">{money(b.workFee)}</span>
            </li>
          </ul>

          {offer && (
            <div className="offer-box">
              <div className="row-between">
                <strong>💡 Порада флориста{offer.event ? ` для події «${offer.event.title}»` : ''}</strong>
                <button className="btn btn-sm btn-outline" onClick={applyRecommended}>
                  Застосувати рекомендації
                </button>
              </div>
              <p className="small">{offer.decor.advice} {offer.packaging.reason}.</p>
            </div>
          )}

          <h4>Упаковка та доповнення</h4>
          {options.data && <OptionPicker options={options.data} selected={selected} onChange={setSelected} recommended={recommended} />}

          <div className="buy-box">
            <QtyInput value={qty} onChange={setQty} />
            <div>
              <div className="price big">{line ? money(line.lineTotal) : money(b.price * qty)}</div>
              {line && line.options.length > 0 && <div className="muted small">{line.summary}</div>}
            </div>
            <button
              className="btn btn-primary btn-lg"
              disabled={!b.available}
              onClick={() => {
                add({ kind: 'catalog', bouquetId: b.id, quantity: qty, optionIds: selected });
                toast(`«${b.name}» додано до кошика`);
              }}
            >
              {b.available ? 'До кошика' : 'Немає в наявності'}
            </button>
            <button className="btn btn-ghost" onClick={() => nav('/cart')}>
              Перейти до кошика →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
