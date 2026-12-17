import { api, CARD_TITLES, fmtDate, money } from '../../api/client';
import { CardType, User } from '../../api/types';
import { Spinner, useFetch } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export default function AdminCustomers() {
  const list = useFetch(() => api.get<User[]>('/admin/users'));
  const toast = useToast();

  const setCard = async (u: User, cardType: CardType) => {
    await api.patch(`/admin/users/${u.id}/card`, { cardType });
    toast(`${u.fullName}: картка «${CARD_TITLES[cardType]}»`);
    list.reload();
  };
  const addBonus = async (u: User) => {
    const v = prompt('Скільки бонусів нарахувати? (відʼємне — списати)', '100');
    if (!v) return;
    try {
      await api.post(`/admin/users/${u.id}/bonus`, { delta: Number(v), reason: 'Нарахування від адміністратора' });
      toast('Баланс оновлено');
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (list.loading) return <Spinner />;
  return (
    <div>
      <h2>Клієнти та картки лояльності</h2>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Клієнт</th>
              <th>Контакти</th>
              <th>Зареєстровано</th>
              <th>Витрачено</th>
              <th>Бонуси</th>
              <th>Картка</th>
            </tr>
          </thead>
          <tbody>
            {list.data
              ?.filter((u) => u.role === 'customer')
              .map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.fullName}</strong>
                  </td>
                  <td className="small">
                    {u.email}
                    <div className="muted">{u.phone}</div>
                  </td>
                  <td className="small">{fmtDate(u.createdAt)}</td>
                  <td>{money(u.totalSpent)}</td>
                  <td>
                    {u.bonusBalance}{' '}
                    <button className="btn btn-sm btn-ghost" onClick={() => addBonus(u)} title="Змінити баланс">
                      ±
                    </button>
                  </td>
                  <td>
                    <select className={`card-select loyalty-${u.cardType}`} value={u.cardType} onChange={(e) => setCard(u, e.target.value as CardType)}>
                      {Object.entries(CARD_TITLES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
