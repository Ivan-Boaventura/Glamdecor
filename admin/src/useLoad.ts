import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

// Carrega um recurso da API e devolve-o com estado de erro e recarga.
export function useLoad<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    if (!url) return;
    setError(null);
    api.get<T>(url).then(setData).catch(e => setError(e.message));
  }, [url]);
  useEffect(reload, [reload]);
  return { data, setData, error, reload };
}
