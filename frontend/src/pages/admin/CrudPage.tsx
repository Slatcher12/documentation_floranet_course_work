import { FormEvent, ReactNode, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, Modal, Spinner, useFetch } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export interface FieldDef<T> {
  key: keyof T & string;
  label: string;
  type?: 'text' | 'number' | 'color' | 'checkbox' | 'select' | 'textarea';
  options?: { value: string; label: string }[];
  required?: boolean;
}

export interface ColumnDef<T> {
  title: string;
  render: (row: T) => ReactNode;
}

/**
 * Узагальнена сторінка CRUD для довідників адмін-панелі (квіти, салони, опції).
 * Повторно використовується з різними описами полів — DRY.
 */
export function CrudPage<T extends { id: number; active?: boolean }>({
  title,
  endpoint,
  columns,
  fields,
  empty,
  deleteLabel = 'Деактивувати',
}: {
  title: string;
  endpoint: string;
  columns: ColumnDef<T>[];
  fields: FieldDef<T>[];
  empty: Omit<T, 'id'>;
  deleteLabel?: string;
}) {
  const list = useFetch(() => api.get<T[]>(endpoint), [endpoint]);
  const toast = useToast();
  const [editing, setEditing] = useState<{ id?: number; data: Omit<T, 'id'> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      if (editing.id) await api.put(`${endpoint}/${editing.id}`, editing.data);
      else await api.post(endpoint, editing.data);
      toast('Збережено');
      setEditing(null);
      list.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const deactivate = async (row: T) => {
    if (!confirm(`${deleteLabel}?`)) return;
    await api.del(`${endpoint}/${row.id}`);
    toast('Деактивовано');
    list.reload();
  };

  const setField = (k: string, v: unknown) => setEditing((ed) => (ed ? { ...ed, data: { ...ed.data, [k]: v } } : ed));

  return (
    <div>
      <div className="row-between">
        <h2>{title}</h2>
        <button
          className="btn btn-primary"
          onClick={() => {
            setError(null);
            setEditing({ data: { ...empty } });
          }}
        >
          + Додати
        </button>
      </div>
      {list.error && <ErrorBox message={list.error} />}
      {list.loading ? (
        <Spinner />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.title}>{c.title}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data?.map((row) => (
                <tr key={row.id} className={row.active === false ? 'inactive' : ''}>
                  {columns.map((c) => (
                    <td key={c.title}>{c.render(row)}</td>
                  ))}
                  <td className="actions">
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        setError(null);
                        const { id, ...data } = row;
                        setEditing({ id, data: data as Omit<T, 'id'> });
                      }}
                    >
                      ✏️
                    </button>
                    {row.active !== false && (
                      <button className="btn btn-sm btn-ghost" onClick={() => deactivate(row)} title={deleteLabel}>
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
      {editing && (
        <Modal title={editing.id ? 'Редагування' : 'Новий запис'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="form-grid">
            {fields.map((f) => {
              const value = (editing.data as Record<string, unknown>)[f.key];
              if (f.type === 'checkbox')
                return (
                  <label key={f.key} className="checkbox span-2">
                    <input type="checkbox" checked={!!value} onChange={(e) => setField(f.key, e.target.checked)} /> {f.label}
                  </label>
                );
              return (
                <label key={f.key} className={`field ${f.type === 'textarea' ? 'span-2' : ''}`}>
                  <span>{f.label}</span>
                  {f.type === 'select' ? (
                    <select value={String(value ?? '')} onChange={(e) => setField(f.key, e.target.value)}>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea value={String(value ?? '')} onChange={(e) => setField(f.key, e.target.value)} rows={3} />
                  ) : (
                    <input
                      type={f.type ?? 'text'}
                      value={value === null || value === undefined ? '' : String(value)}
                      required={f.required}
                      step={f.type === 'number' ? 'any' : undefined}
                      onChange={(e) => setField(f.key, f.type === 'number' ? Number(e.target.value) : e.target.value || null)}
                    />
                  )}
                </label>
              );
            })}
            {error && <div className="alert alert-error span-2">{error}</div>}
            <div className="span-2 row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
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
