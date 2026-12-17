/** Notifica a las pantallas que los datos del servidor cambiaron (se vuelven a consultar con useData). */
let version = 0;
const listeners = new Set<() => void>();
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getVersion = () => version;
export const bump = () => { version++; listeners.forEach((l) => l()); };

/** Estado de conectividad con la API (para mostrar un aviso claro si el backend no está en ejecución). */
let apiError: string | null = null;
const errListeners = new Set<() => void>();
export const subscribeApiError = (l: () => void) => { errListeners.add(l); return () => { errListeners.delete(l); }; };
export const getApiError = () => apiError;
export const setApiError = (e: string | null) => { if (apiError !== e) { apiError = e; errListeners.forEach((l) => l()); } };
