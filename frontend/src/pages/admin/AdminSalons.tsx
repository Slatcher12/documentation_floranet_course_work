import { Salon } from '../../api/types';
import { CrudPage } from './CrudPage';

export default function AdminSalons() {
  return (
    <CrudPage<Salon>
      title="Салони мережі"
      endpoint="/admin/salons"
      empty={{ name: '', address: '', phone: '', openHours: '09:00–20:00', active: true }}
      columns={[
        { title: 'Назва', render: (s) => <strong>{s.name}</strong> },
        { title: 'Адреса', render: (s) => s.address },
        { title: 'Телефон', render: (s) => s.phone },
        { title: 'Години роботи', render: (s) => s.openHours },
        { title: 'Статус', render: (s) => (s.active ? 'працює' : 'закритий') },
      ]}
      fields={[
        { key: 'name', label: 'Назва', required: true },
        { key: 'phone', label: 'Телефон' },
        { key: 'address', label: 'Адреса', type: 'textarea', required: true },
        { key: 'openHours', label: 'Години роботи' },
        { key: 'active', label: 'Салон працює', type: 'checkbox' },
      ]}
    />
  );
}
