import { api } from '../api/client';
import { Salon } from '../api/types';
import { Spinner, useFetch } from '../components/ui';

export default function SalonsPage() {
  const salons = useFetch(() => api.get<Salon[]>('/salons'));
  return (
    <div className="container page">
      <h1>Наші салони</h1>
      <p className="muted">Забрати букет можна в будь-якому салоні мережі, або замовити доставку по місту.</p>
      {salons.loading ? (
        <Spinner />
      ) : (
        <div className="grid">
          {salons.data?.map((s) => (
            <div key={s.id} className="card pad salon-card">
              <div className="salon-icon">🏪</div>
              <h3>{s.name}</h3>
              <p>📍 {s.address}</p>
              <p>📞 {s.phone}</p>
              <p className="muted">🕘 {s.openHours}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
