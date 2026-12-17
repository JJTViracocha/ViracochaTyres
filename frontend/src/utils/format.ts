export const pad = (n: number, l: number) => String(n).padStart(l, '0');
export const bs = (n: number) => 'Bs ' + (n || 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = (n: number) => (n || 0).toLocaleString('es-BO');
const p2 = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => ymd(new Date());
export const nowLocal = () => { const d = new Date(); return `${ymd(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const addDays = (iso: string, n: number) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const daysAgo = (n: number) => addDays(today(), -n);
export const atDays = (n: number, h = 10, m = 0) => `${daysAgo(n)}T${p2(h)}:${p2(m)}`;
export const fdate = (s?: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');
export const fdt = (s?: string) => (s ? fdate(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '—');
export const monthKey = (s: string) => s.slice(0, 7);
const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const monthLabel = (k: string) => { const [y, m] = k.split('-'); return MES[+m - 1] + ' ' + y.slice(2); };
export const lastMonths = (n: number) => {
  const out: string[] = []; const d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${p2(x.getMonth() + 1)}`); }
  return out;
};
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const uid = () => Math.random().toString(36).slice(2, 9);
