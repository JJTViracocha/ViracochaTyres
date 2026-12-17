import { ReactNode, useSyncExternalStore } from 'react';
import { getApiError, subscribeApiError } from '../../services/changes';
import { Inbox } from 'lucide-react';

const tones: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', red: 'bg-red-50 text-red-700 ring-red-600/20', amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20', gray: 'bg-neutral-100 text-neutral-700 ring-neutral-500/20', brand: 'bg-brand-50 text-brand-800 ring-brand-700/20',
};
export const toneFor = (s: string) => {
  if (['Disponible', 'Activo', 'Completada', 'Recibida', 'Confirmada', 'Vigente', 'Atendida', 'Convertida en venta', 'Ingreso', 'Entrada', 'Cobro', 'Pago', 'Anticipo', 'Abierta'].includes(s)) return 'green';
  if (['Reservada', 'Pendiente', 'Parcial', 'En revisión', 'Nueva', 'Pocas unidades', 'Ajuste', 'Reclamada'].includes(s)) return 'amber';
  if (['Vendida', 'Importación', 'Local', 'Transferencia'].includes(s)) return 'blue';
  if (['Dañada', 'Anulada', 'Cancelada', 'Vencida', 'Agotado', 'Retirada del inventario', 'Inactivo', 'Egreso', 'Salida', 'Reembolso', 'Cerrada'].includes(s)) return 'red';
  return 'gray';
};
export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}
export const Status = ({ value }: { value: string }) => <Badge tone={toneFor(value)}>{value}</Badge>;

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">{title}</h1>{subtitle && <p className="mt-0.5 text-sm text-neutral-500">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function StatCard({ label, value, hint, tone = 'neutral', icon }: { label: string; value: ReactNode; hint?: string; tone?: 'neutral' | 'brand' | 'warn' | 'danger'; icon?: ReactNode }) {
  const c = { neutral: 'text-neutral-900', brand: 'text-brand-700', warn: 'text-amber-600', danger: 'text-red-600' }[tone];
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p><span className="text-neutral-400">{icon}</span></div>
      <p className={`mt-1.5 text-xl font-bold ${c}`}>{value}</p>{hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: string; count?: number }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-neutral-300">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${value === t.id ? 'border-brand-700 text-brand-800' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-neutral-200 px-1.5 text-xs">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
export const Empty = ({ text = 'No hay registros para mostrar' }: { text?: string }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-neutral-400"><Inbox className="h-8 w-8" /><p className="text-sm">{text}</p></div>
);
export function Loading() {
  const err = useSyncExternalStore(subscribeApiError, getApiError);
  if (err) return <div className="mx-auto my-12 max-w-lg rounded-lg border border-red-200 bg-red-50 p-5 text-center text-sm text-red-700"><p className="font-semibold">Sin conexión con el servidor</p><p className="mt-1">{err}</p></div>;
  return <div className="py-16 text-center text-sm text-neutral-400">Cargando…</div>;
}
export function Field({ label, error, children, span = 1, hint }: { label: string; error?: string; children: ReactNode; span?: 1 | 2 | 3; hint?: string }) {
  return (
    <div className={span === 2 ? 'sm:col-span-2' : span === 3 ? 'sm:col-span-2 lg:col-span-3' : ''}>
      <label className="label">{label}</label>{children}
      {hint && !error && <p className="mt-1 text-xs text-neutral-400">{hint}</p>}{error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
export const KV = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-neutral-100 py-1.5 text-sm"><span className="text-neutral-500">{k}</span><span className="text-right font-medium text-neutral-900">{v}</span></div>
);
