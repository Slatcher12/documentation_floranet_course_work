import { Link } from 'react-router-dom';
import { money } from '../api/client';
import { Bouquet, EventType } from '../api/types';
import { BouquetArt } from './BouquetArt';

export function BouquetCard({ bouquet, events }: { bouquet: Bouquet; events?: EventType[] }) {
  const ev = events?.find((e) => e.code === bouquet.eventCode);
  const stems = bouquet.items.map((i) => ({ color: i.flower?.color ?? '#ccc', quantity: i.quantity, kind: i.flower?.kind, name: i.flower?.name }));
  return (
    <Link to={`/bouquets/${bouquet.id}`} className="card bouquet-card">
      <div className="bouquet-card-img">
        {bouquet.imageUrl ? <img src={bouquet.imageUrl} alt={bouquet.name} /> : <BouquetArt stems={stems} seed={`b${bouquet.id}`} size={190} />}
        {bouquet.isNew && <span className="ribbon-new">Новинка</span>}
        {!bouquet.available && <span className="ribbon-out">Немає в наявності</span>}
      </div>
      <div className="bouquet-card-body">
        <div className="muted small">{ev ? `${ev.icon} ${ev.title}` : '🌿 Універсальний'}</div>
        <h3>{bouquet.name}</h3>
        <p className="muted small clamp-2">{bouquet.description}</p>
        <div className="row-between">
          <strong className="price">{money(bouquet.price)}</strong>
          <span className="link-more">Детальніше →</span>
        </div>
      </div>
    </Link>
  );
}
