export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export function buildPage<T>(items: T[], total: number, page: number, limit: number): Paginated<T> {
  return { items, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

export function safeSort(sortBy: string | undefined, allowed: string[], fallback: string) {
  return sortBy && allowed.includes(sortBy) ? sortBy : fallback;
}

export function normalizeOrder(order?: string): 'ASC' | 'DESC' {
  return order?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
}
