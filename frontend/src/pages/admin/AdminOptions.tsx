import { money } from '../../api/client';
import { ProductOption } from '../../api/types';
import { CrudPage } from './CrudPage';

const KINDS = [
  { value: 'packaging', label: 'Упаковка' },
  { value: 'ribbon', label: 'Стрічка' },
  { value: 'card', label: 'Листівка' },
  { value: 'extra', label: 'Доповнення' },
];

export default function AdminOptions() {
  return (
    <CrudPage<ProductOption>
      title="Упаковка, стрічки, листівки та доповнення"
      endpoint="/admin/options"
      empty={{ code: '', kind: 'packaging', name: '', price: 0, active: true }}
      columns={[
        { title: 'Код', render: (o) => <code>{o.code}</code> },
        { title: 'Тип', render: (o) => KINDS.find((k) => k.value === o.kind)?.label },
        { title: 'Назва', render: (o) => o.name },
        { title: 'Ціна', render: (o) => money(o.price) },
        { title: 'Статус', render: (o) => (o.active ? 'активна' : 'неактивна') },
      ]}
      fields={[
        { key: 'code', label: 'Код (латиниця)', required: true },
        { key: 'kind', label: 'Тип', type: 'select', options: KINDS },
        { key: 'name', label: 'Назва', required: true },
        { key: 'price', label: 'Ціна, грн', type: 'number', required: true },
        { key: 'active', label: 'Активна', type: 'checkbox' },
      ]}
    />
  );
}
