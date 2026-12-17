import { FormEvent, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { Spinner, useFetch } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const FIELDS: [string, string][] = [
  ['delivery_standard_price', 'Вартість курʼєрської доставки, грн'],
  ['delivery_express_price', 'Вартість експрес-доставки, грн'],
  ['free_delivery_threshold', 'Безкоштовна курʼєрська доставка від, грн'],
  ['custom_assembly_fee', 'Робота флориста для авторського букета, грн'],
];

export default function AdminSettings() {
  const settings = useFetch(() => api.get<Record<string, string>>('/admin/settings'));
  const [form, setForm] = useState<Record<string, string>>({});
  const toast = useToast();
  useEffect(() => {
    if (settings.data) setForm(settings.data);
  }, [settings.data]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', Object.fromEntries(FIELDS.map(([k]) => [k, Number(form[k])])));
      toast('Налаштування збережено');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (settings.loading) return <Spinner />;
  return (
    <div>
      <h2>Налаштування</h2>
      <form className="card pad form-grid narrow-form" onSubmit={submit}>
        {FIELDS.map(([k, label]) => (
          <label key={k} className="field span-2">
            <span>{label}</span>
            <input type="number" min={0} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
        <button className="btn btn-primary">Зберегти</button>
      </form>
    </div>
  );
}
