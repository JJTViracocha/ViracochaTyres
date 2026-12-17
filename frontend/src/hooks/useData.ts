import { useEffect, useState, useSyncExternalStore } from 'react';
import { getVersion, subscribe } from '../services/changes';

/** Ejecuta un servicio asíncrono y se vuelve a ejecutar cuando cambian los datos locales. */
export function useData<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const ver = useSyncExternalStore(subscribe, getVersion);
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string }>({ loading: true });
  useEffect(() => {
    let live = true;
    fetcher().then((data) => live && setState({ data, loading: false })).catch((e) => live && setState({ loading: false, error: String(e?.message || e) }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ver, ...deps]);
  return state;
}
