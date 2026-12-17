import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { bump, setApiError } from './changes';

export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/** Cliente HTTP único hacia la API REST de NestJS (con cookies HttpOnly y protección CSRF). */
export const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  withCredentials: true,
});

let csrfTokenMemory: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerSessionExpiredHandler(cb: () => void) {
  onSessionExpired = cb;
}

export function setCsrfToken(token: string | null) {
  csrfTokenMemory = token;
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)vt_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCsrfCookie() || csrfTokenMemory;
  if (existing) return existing;
  try {
    const r = await api.get<{ csrfToken: string }>('/auth/csrf');
    csrfTokenMemory = r.data?.csrfToken || readCsrfCookie();
    return csrfTokenMemory;
  } catch {
    return null;
  }
}

const MUTATING = new Set(['post', 'put', 'patch', 'delete']);

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (MUTATING.has(method)) {
    const token = readCsrfCookie() || csrfTokenMemory || (await ensureCsrfToken());
    if (token) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const csrf = readCsrfCookie() || csrfTokenMemory || (await ensureCsrfToken());
      const res = await axios.post(
        `${API_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 15000,
          headers: csrf ? { 'X-CSRF-Token': csrf } : undefined,
        },
      );
      if (res.data?.csrfToken) csrfTokenMemory = res.data.csrfToken;
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/me'];

api.interceptors.response.use(
  (r) => {
    setApiError(null);
    return r;
  },
  async (err: AxiosError<any>) => {
    if (!err.response) {
      const msg = `No se pudo conectar con la API (${API_URL}). Verifique que el backend esté en ejecución y que PostgreSQL esté iniciado.`;
      setApiError(msg);
      return Promise.reject(new Error(msg));
    }
    setApiError(null);

    const reqConfig = (err.config || {}) as AxiosRequestConfig & { _retry?: boolean };
    const url = reqConfig.url || '';
    const isAuthPath = SKIP_REFRESH_PATHS.some((p) => url.includes(p));

    if (err.response.status === 401 && !reqConfig._retry && !isAuthPath) {
      reqConfig._retry = true;
      const refreshed = await tryRefreshSession();
      if (refreshed) {
        const csrf = readCsrfCookie() || csrfTokenMemory;
        if (csrf && MUTATING.has((reqConfig.method || 'get').toLowerCase())) {
          reqConfig.headers = { ...(reqConfig.headers || {}), 'X-CSRF-Token': csrf };
        }
        return api.request(reqConfig);
      }
      onSessionExpired?.();
    }

    const m = err.response.data?.message;
    return Promise.reject(new Error(Array.isArray(m) ? m.join('. ') : m || `Error del servidor (${err.response.status})`));
  },
);

export const get = async <T>(url: string, params?: Record<string, unknown>): Promise<T> => (await api.get<T>(url, { params })).data;
/** Ejecuta una operación de escritura y avisa a las pantallas para que se refresquen. */
export const mutate = async <T>(fn: () => Promise<AxiosResponse<T>>): Promise<T> => {
  const r = await fn();
  bump();
  return r.data;
};
export const post = <T = any>(url: string, body?: unknown) => mutate<T>(() => api.post(url, body));
export const patch = <T = any>(url: string, body?: unknown) => mutate<T>(() => api.patch(url, body));
export const put = <T = any>(url: string, body?: unknown) => mutate<T>(() => api.put(url, body));
export const del = <T = any>(url: string) => mutate<T>(() => api.delete(url));

export function makeCrud<T extends { id: string }>(path: string) {
  return {
    list: () => get<T[]>(path),
    get: (id: string) => get<T>(`${path}/${id}`),
    create: (dto: any) => post<T>(path, dto),
    update: (id: string, dto: any) => patch<T>(`${path}/${id}`, dto),
    /** Eliminación lógica (conserva el historial) */
    remove: async (id: string): Promise<void> => {
      await del(`${path}/${id}`);
    },
    restore: async (id: string): Promise<void> => {
      await post(`${path}/${id}/restore`);
    },
  };
}
