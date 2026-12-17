import { money } from '../../api/client';
import { Flower } from '../../api/types';
import { CrudPage } from './CrudPage';

export default function AdminFlowers() {
  return (
    <CrudPage<Flower>
      title="Квіти та склад"
      endpoint="/admin/flowers"
      empty={{ name: '', kind: 'flower', color: '#e75480', price: 50, stock: 100, active: true }}
      columns={[
        { title: '', render: (f) => <span className="dot big" style={{ background: f.color }} /> },
        { title: 'Назва', render: (f) => f.name },
        { title: 'Тип', render: (f) => (f.kind === 'flower' ? 'Квітка' : 'Зелень') },
        { title: 'Ціна/шт', render: (f) => money(f.price) },
        { title: 'Залишок', render: (f) => <span className={f.stock < 30 ? 'text-danger' : ''}>{f.stock} шт</span> },
        { title: 'Статус', render: (f) => (f.active ? 'активна' : 'неактивна') },
      ]}
      fields={[
        { key: 'name', label: 'Назва', required: true },
        { key: 'kind', label: 'Тип', type: 'select', options: [{ value: 'flower', label: 'Квітка' }, { value: 'greenery', label: 'Зелень' }] },
        { key: 'color', label: 'Колір', type: 'color' },
        { key: 'price', label: 'Ціна за стебло, грн', type: 'number', required: true },
        { key: 'stock', label: 'Залишок на складі, шт', type: 'number', required: true },
        { key: 'active', label: 'Активна (доступна для продажу)', type: 'checkbox' },
      ]}
    />
  );
}
