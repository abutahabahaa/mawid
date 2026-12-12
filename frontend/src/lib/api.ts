import type { PageMeta } from './types';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const TOKEN_KEY = 'mawid_token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors: string[] = []) {
    super(message);
  }
}

export const tokenStore = {
  get: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY)),
  set(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
    document.cookie = `${TOKEN_KEY}=1; path=/; max-age=${60 * 60 * 24}; SameSite=Lax`;
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    document.cookie = `${TOKEN_KEY}=; path=/; max-age=0`;
  },
};

type Query = Record<string, string | number | boolean | undefined | null>;

export function toQuery(params: Query = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

async function request<T>(method: string, path: string, body?: unknown, raw = false): Promise<{ data: T; meta?: PageMeta } | Response> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  // send the JWT token with every request
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection.');
  }

  if (res.status === 401 && token) {
    tokenStore.clear();
    if (typeof window !== 'undefined' && !location.pathname.startsWith('/login')) location.href = '/login?expired=1';
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 403 && String(err.message).startsWith('PASSWORD_CHANGE_REQUIRED') && typeof window !== 'undefined'
      && location.pathname !== '/change-password') {
      location.href = '/change-password';
    }
    throw new ApiError(res.status, err.message ?? `Request failed (${res.status})`, err.errors ?? []);
  }
  if (raw) return res;
  const json = await res.json();
  return { data: json.data as T, meta: json.meta };
}

export const api = {
  get: async <T>(path: string, query?: Query) => ((await request<T>('GET', path + toQuery(query))) as { data: T }).data,
  page: async <T>(path: string, query?: Query) => (await request<T[]>('GET', path + toQuery(query))) as { data: T[]; meta: PageMeta },
  post: async <T>(path: string, body?: unknown) => ((await request<T>('POST', path, body ?? {})) as { data: T }).data,
  put: async <T>(path: string, body?: unknown) => ((await request<T>('PUT', path, body ?? {})) as { data: T }).data,
  patch: async <T>(path: string, body?: unknown) => ((await request<T>('PATCH', path, body ?? {})) as { data: T }).data,
  delete: async <T>(path: string) => ((await request<T>('DELETE', path)) as { data: T }).data,
  async download(path: string, filename: string) {
    const res = (await request<never>('GET', path, undefined, true)) as Response;
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
  },
};
