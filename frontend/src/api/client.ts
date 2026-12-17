const TOKEN_KEY = 'floranet.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** Тонка обгортка над fetch для REST API бекенду. */
async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${url}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.set(null);
      window.dispatchEvent(new Event('floranet:logout'));
    }
    throw new ApiError(data.message ?? `Помилка ${res.status}`, res.status);
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T>(url: string, body: unknown) => request<T>('PUT', url, body),
  patch: <T>(url: string, body: unknown) => request<T>('PATCH', url, body),
  del: <T>(url: string) => request<T>('DELETE', url),
};

export const money = (n: number) =>
  `${(Math.round(n * 100) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₴`;

export const fmtDate = (s: string) => {
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  return d.toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const STATUS_TITLES: Record<string, string> = {
  new: 'Нове',
  confirmed: 'Підтверджене',
  assembling: 'Збирається',
  ready: 'Готове',
  delivering: 'Доставляється',
  completed: 'Виконане',
  cancelled: 'Скасоване',
};

export const DELIVERY_TITLES: Record<string, string> = {
  pickup: 'Самовивіз',
  standard: 'Курʼєр',
  express: 'Експрес',
};

export const CARD_TITLES: Record<string, string> = { bonus: 'Бонусна', gold: 'Gold', social: 'Соціальна' };
