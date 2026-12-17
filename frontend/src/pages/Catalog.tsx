import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { Bouquet, EventType } from '../api/types';
import { BouquetCard } from '../components/BouquetCard';
import { Empty, ErrorBox, Spinner, useFetch } from '../components/ui';

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const events = useFetch(() => api.get<EventType[]>('/events'));
  const qs = params.toString();
  const bouquets = useFetch(() => api.get<Bouquet[]>(`/bouquets?${qs}`), [qs]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const event = params.get('event') ?? '';

  return (
    <div className="container page">
      <h1>Каталог букетів</h1>
      <div className="chips">
        <button className={`chip ${!event ? 'active' : ''}`} onClick={() => set('event', '')}>
          Усі
        </button>
        {events.data?.map((e) => (
          <button key={e.code} className={`chip ${event === e.code ? 'active' : ''}`} onClick={() => set('event', e.code)}>
            {e.icon} {e.title}
          </button>
        ))}
      </div>

      <div className="filters">
        <input placeholder="🔍 Пошук за назвою…" defaultValue={params.get('search') ?? ''} onChange={(e) => set('search', e.target.value)} />
        <input type="number" placeholder="Ціна від" defaultValue={params.get('minPrice') ?? ''} onChange={(e) => set('minPrice', e.target.value)} />
        <input type="number" placeholder="Ціна до" defaultValue={params.get('maxPrice') ?? ''} onChange={(e) => set('maxPrice', e.target.value)} />
        <select value={params.get('sort') ?? ''} onChange={(e) => set('sort', e.target.value)}>
          <option value="">Спершу новинки</option>
          <option value="price_asc">Дешевші спочатку</option>
          <option value="price_desc">Дорожчі спочатку</option>
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={params.get('isNew') === 'true'} onChange={(e) => set('isNew', e.target.checked ? 'true' : '')} /> Лише новинки
        </label>
      </div>

      {event && (
        <p className="muted">
          Показано букети для події та універсальні букети. Не знайшли потрібного?{' '}
          <a href={`/constructor?event=${event}`}>Зберіть власний у конструкторі →</a>
        </p>
      )}

      {bouquets.error && <ErrorBox message={bouquets.error} />}
      {bouquets.loading ? (
        <Spinner />
      ) : bouquets.data?.length ? (
        <div className="grid">{bouquets.data.map((b) => <BouquetCard key={b.id} bouquet={b} events={events.data ?? []} />)}</div>
      ) : (
        <Empty>Нічого не знайдено 🌱 Спробуйте змінити фільтри.</Empty>
      )}
    </div>
  );
}
