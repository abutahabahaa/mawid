'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';

export function useApi<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const lastRequest = useRef(0);

  const reload = useCallback(async () => {
    // only the newest request is allowed to update the state
    const id = ++lastRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (id === lastRequest.current) setData(result);
    } catch (e) {
      if (id === lastRequest.current) setError(e instanceof ApiError ? e.message : 'Unexpected error');
    } finally {
      if (id === lastRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, deps);

  return { data, setData, error, loading, reload };
}