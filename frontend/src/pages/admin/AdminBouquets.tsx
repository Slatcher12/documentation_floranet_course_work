import { FormEvent, useState } from 'react';
import { api, money } from '../../api/client';
import { Bouquet, EventType, Flower } from '../../api/types';
import { BouquetArt } from '../../components/BouquetArt';
import { Modal, Spinner, useFetch } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

interface Draft {
  id?: number;
  name: string;
  description: string;
  eventCode: string;
  workFee: number;
  imageUrl: string;
  isNew: boolean;
  active: boolean;
  items: { flowerId: number; quantity: number }[];
}

const emptyDraft: Draft = { name: '', description: '', eventCode: '', workFee: 100, imageUrl: '', isNew: true, active: true, items: [] };

export default function AdminBouquets() {
  const list = useFetch(() => api.get<Bouquet[]>('/admin/bouquets'));
  const flowers = useFetch(() => api.get<Flower[]>('/admin/flowers'));
  const events = useFetch(() => api.get<EventType[]>('/events'));
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = (b?: Bouquet) => {
    setError(null);
    setDraft(
      b
        ? {
            id: b.id,
            name: b.name,
            description: b.description ?? '',
            eventCode: b.eventCode ?? '',
            workFee: b.workFee,
            imageUrl: b.imageUrl ?? '',
            isNew: b.isNew,
            active: b.active,
            items: b.items.map((i) => ({ flowerId: i.flowerId, quantity: i.quantity })),
          }
        : { ...emptyDraft, items: [] },
    );
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const body = { ...draft, eventCode: draft.eventCode || null, imageUrl: draft.imageUrl || null, description: draft.description || null };
    try {
      if (draft.id) await api.put(`/admin/bouquets/${draft.id}`, body);
      else await api.post('/admin/bouquets', body);
      toast(draft.id ? 'Букет оновлено' : draft.isNew ? 'Букет додано — клієнти отримали сповіщення про новинку 🔔' : 'Букет додано');
      setDraft(null);
      list.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async (b: Bouquet) => {
    if (!confirm(`Зняти «${b.name}» з продажу?`)) return;
    await api.del(`/admin/bouquets/${b.id}`);
    list.reload();
  };

  const fl = flowers.data ?? [];
  const draftPrice = draft ? draft.items.reduce((s, i) => s + (fl.find((f) => f.id === i.flowerId)?.price ?? 0) * i.quantity, draft.workFee) : 0;

  return (
    <div>
      <div className="row-between">
        <h2>Букети каталогу</h2>
        <button className="btn btn-primary" onClick={() => open()}>
          + Новий букет
        </button>
      </div>
      {list.loading ? (
        <Spinner />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th />
                <th>Назва</th>
                <th>Подія</th>
                <th>Склад</th>
                <th>Ціна</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data?.map((b) => (
                <tr key={b.id} className={b.active ? '' : 'inactive'}>
                  <td>
                    <BouquetArt stems={b.items.map((i) => ({ color: i.flower?.color ?? '#ccc', quantity: i.quantity, kind: i.flower?.kind }))} seed={`b${b.id}`} size={56} />
                  </td>
                  <td>
                    <strong>{b.name}</strong> {b.isNew && <span className="badge badge-new">new</span>}
                  </td>
                  <td>{events.data?.find((e) => e.code === b.eventCode)?.title ?? '—'}</td>
                  <td className="small">{b.items.map((i) => `${i.flower?.name} × ${i.quantity}`).join(', ')}</td>
                  <td>{money(b.price)}</td>
                  <td>{b.active ? (b.available ? 'у продажу' : 'немає квітів') : 'знято'}</td>
                  <td className="actions">
                    <button className="btn btn-sm btn-outline" onClick={() => open(b)}>
                      ✏️
                    </button>
                    {b.active && (
                      <button className="btn btn-sm btn-ghost" onClick={() => remove(b)}>
                        🚫
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {draft && (
        <Modal title={draft.id ? 'Редагування букета' : 'Новий букет'} onClose={() => setDraft(null)} wide>
          <form onSubmit={save} className="bouquet-editor">
            <div className="form-grid">
              <label className="field span-2">
                <span>Назва *</span>
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required minLength={2} />
              </label>
              <label className="field span-2">
                <span>Опис</span>
                <textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </label>
              <label className="field">
                <span>Подія</span>
                <select value={draft.eventCode} onChange={(e) => setDraft({ ...draft, eventCode: e.target.value })}>
                  <option value="">Універсальний</option>
                  {events.data?.map((e) => (
                    <option key={e.code} value={e.code}>
                      {e.icon} {e.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Робота флориста, грн</span>
                <input type="number" min={0} value={draft.workFee} onChange={(e) => setDraft({ ...draft, workFee: Number(e.target.value) })} />
              </label>
              <label className="field span-2">
                <span>URL фото (необовʼязково — інакше генерується ілюстрація)</span>
                <input value={draft.imageUrl} onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })} placeholder="https://…" />
              </label>
              <label className="checkbox">
                <input type="checkbox" checked={draft.isNew} onChange={(e) => setDraft({ ...draft, isNew: e.target.checked })} /> Новинка (сповістити клієнтів)
              </label>
              <label className="checkbox">
                <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> У продажу
              </label>
            </div>
            <div>
              <h4>Склад (Composite)</h4>
              {draft.items.map((it, idx) => (
                <div key={idx} className="comp-row">
                  <select
                    value={it.flowerId}
                    onChange={(e) => setDraft({ ...draft, items: draft.items.map((x, i) => (i === idx ? { ...x, flowerId: Number(e.target.value) } : x)) })}
                  >
                    {fl.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({money(f.price)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) => setDraft({ ...draft, items: draft.items.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)) })}
                  />
                  <button type="button" className="btn-icon" onClick={() => setDraft({ ...draft, items: draft.items.filter((_, i) => i !== idx) })}>
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => fl[0] && setDraft({ ...draft, items: [...draft.items, { flowerId: fl[0].id, quantity: 5 }] })}
              >
                + Додати квітку
              </button>
              <div className="center">
                <BouquetArt
                  stems={draft.items.map((i) => {
                    const f = fl.find((x) => x.id === i.flowerId);
                    return { color: f?.color ?? '#ccc', quantity: i.quantity, kind: f?.kind };
                  })}
                  seed="editor"
                  size={200}
                />
                <div className="price big">{money(draftPrice)}</div>
              </div>
            </div>
            {error && <div className="alert alert-error span-all">{error}</div>}
            <div className="row-end span-all">
              <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
                Скасувати
              </button>
              <button className="btn btn-primary">Зберегти</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
