import { useCallback, useEffect, useRef, useState } from 'react';
import { extractApiError } from './axios';

export interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: (value: T | null) => void;
}

/**
 * Loads data from the Learning API. There is no fallback data: if the request fails,
 * `error` is set and `data` stays null, so pages render an error or empty state.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: React.DependencyList = []): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  /** The newest request: a slow answer to an older one (another period, another course) is ignored. */
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const value = await fetcherRef.current();
      if (latest.current === mine) setData(value);
    } catch (err) {
      if (latest.current === mine) setError(extractApiError(err));
    } finally {
      if (latest.current === mine) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload, setData };
}
