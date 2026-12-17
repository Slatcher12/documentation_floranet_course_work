import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { Bouquet, EventType } from '../api/types';
import { BouquetArt } from '../components/BouquetArt';
import { BouquetCard } from '../components/BouquetCard';
import { Spinner, useFetch } from '../components/ui';

export default function Home() {
  const events = useFetch(() => api.get<EventType[]>('/events'));
  const fresh = useFetch(() => api.get<Bouquet[]>('/bouquets?isNew=true'));
  const cards = useFetch(() => api.get<{ type: string; title: string; perks: string[] }[]>('/loyalty-cards'));

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <h1>Квіти, що кажуть більше за слова</h1>
            <p className="lead">
              Мережа салонів FloraNet: букети з каталогу та авторські композиції на замовлення, доставка по місту за 90 хвилин,
              бонуси за кожну покупку.
            </p>
            <div className="hero-actions">
              <Link to="/catalog" className="btn btn-primary btn-lg">
                Обрати букет
              </Link>
              <Link to="/constructor" className="btn btn-outline btn-lg">
                🎨 Зібрати свій
              </Link>
            </div>
          </div>
          <div className="hero-art">
            <BouquetArt
              seed="hero"
              size={340}
              wrap="#f6e7d8"
              stems={[
                { color: '#ff8fab', quantity: 7 },
                { color: '#f8f9fa', quantity: 5 },
                { color: '#c1121f', quantity: 3 },
                { color: '#f4acb7', quantity: 4 },
                { color: '#8fbc8f', quantity: 3, kind: 'greenery' },
              ]}
            />
          </div>
        </div>
      </section>

      <section className="container section">
        <h2>Букети до події</h2>
        {events.loading ? (
          <Spinner />
        ) : (
          <div className="events-grid">
            {events.data?.map((e) => (
              <Link key={e.code} to={`/catalog?event=${e.code}`} className="event-tile">
                <span className="event-icon">{e.icon}</span>
                <strong>{e.title}</strong>
                <span className="muted small">{e.description}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="container section">
        <div className="row-between">
          <h2>Новинки сезону</h2>
          <Link to="/catalog?isNew=true">Усі новинки →</Link>
        </div>
        {fresh.loading ? <Spinner /> : <div className="grid">{fresh.data?.slice(0, 4).map((b) => <BouquetCard key={b.id} bouquet={b} events={events.data ?? []} />)}</div>}
      </section>

      <section className="container section">
        <h2>Картки клієнта</h2>
        <div className="cards-grid">
          {cards.data?.map((c) => (
            <div key={c.type} className={`loyalty-card loyalty-${c.type}`}>
              <div className="loyalty-title">{c.title}</div>
              <ul>
                {c.perks.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="container section features">
        <div>🚚<h4>Доставка</h4><p className="muted">Самовивіз, курʼєр або експрес за 90 хв.</p></div>
        <div>🎁<h4>Упаковка й декор</h4><p className="muted">Коробки, кошики, стрічки, листівки та топпери.</p></div>
        <div>💎<h4>Бонуси</h4><p className="muted">До 5 % повертаються бонусами, оплата бонусами до 30 %.</p></div>
        <div>🔔<h4>Сповіщення</h4><p className="muted">Повідомимо, коли букет готовий, про новинки та акції.</p></div>
      </section>
    </>
  );
}
