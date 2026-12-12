'use client';
import { useCallback, useState } from 'react';
import { usePreferences } from '@/context/PreferencesContext';
import { useDebounce } from './useDebounce';

// page, search, sort and filters for list pages
export function useListQuery<F extends Record<string, string>>(initialFilters: F, initialSort = { sortBy: '', sortOrder: 'DESC' as 'ASC' | 'DESC' }) {
  const { prefs } = usePreferences();
  const [page, setPage] = useState(1);
  const [search, setSearchRaw] = useState('');
  const [filters, setFilters] = useState<F>(initialFilters);
  const [sort, setSort] = useState(initialSort);
  const debouncedSearch = useDebounce(search);

  const setSearch = useCallback((s: string) => { setSearchRaw(s); setPage(1); }, []);
  const setFilter = useCallback((key: keyof F, value: string) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); }, []);
  const toggleSort = useCallback((field: string) => {
    setSort((s) => ({ sortBy: field, sortOrder: s.sortBy === field && s.sortOrder === 'ASC' ? 'DESC' : 'ASC' }));
  }, []);

  const query = { page, limit: prefs.itemsPerPage, search: debouncedSearch, ...sort, ...filters };
  return { query, page, setPage, search, setSearch, filters, setFilter, sort, toggleSort, deps: [JSON.stringify(query)] };
}
