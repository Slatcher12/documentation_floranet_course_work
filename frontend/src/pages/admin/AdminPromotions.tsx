import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const TEMPLATES = [
  { title: '−15 % на тюльпани до 8 березня', message: 'Лише цього тижня всі букети з тюльпанами зі знижкою 15 %. Встигніть замовити!' },
  { title: 'Подвійні бонуси на вихідних', message: 'У суботу та неділю за кожне замовлення нараховуємо вдвічі більше бонусів.' },
  { title: 'Новий салон на Сихові', message: 'Ми відкрилися за новою адресою! Перші 50 клієнтів отримають листівку в подарунок.' },
];

export default function AdminPromotions() {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', message: '' });
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const r = await api.post<{ sent: number }>('/admin/promotions', form);
      toast(`Розсилку надіслано ${r.sent} клієнтам`);
      setForm({ title: '', message: '' });
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <h2>Розсилки та акції</h2>
      <p className="muted">
        Повідомлення публікується як доменна подія <code>promotion.published</code>; спостерігач NotificationService доставляє його всім клієнтам у
        кабінет, а також e-mail/SMS згідно з їхніми налаштуваннями.
      </p>
      <div className="chips">
        {TEMPLATES.map((t) => (
          <button key={t.title} className="chip" onClick={() => setForm(t)}>
            📄 {t.title}
          </button>
        ))}
      </div>
      <form className="card pad form-grid narrow-form" onSubmit={submit}>
        <label className="field span-2">
          <span>Заголовок</span>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />
        </label>
        <label className="field span-2">
          <span>Текст повідомлення</span>
          <textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required minLength={3} />
        </label>
        <button className="btn btn-primary" disabled={sending}>
          📣 Надіслати всім клієнтам
        </button>
      </form>
    </div>
  );
}
