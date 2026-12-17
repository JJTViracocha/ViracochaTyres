import { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const COLORS = ['#9d1a2e', '#525252', '#d97706', '#0f766e', '#1d4ed8', '#7c3aed', '#a3a3a3'];
const fmt = (v: any) => (typeof v === 'number' ? v.toLocaleString('es-BO', { maximumFractionDigits: 2 }) : v);
export type Serie = { key: string; name?: string; color?: string };

export function ChartCard({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}><h3 className="mb-3 text-sm font-semibold text-neutral-800">{title}</h3><div className="h-64">{children}</div></div>;
}
export function BarBox({ data, xKey, series, layout = 'horizontal' }: { data: any[]; xKey: string; series: Serie[]; layout?: 'horizontal' | 'vertical' }) {
  if (!data.length) return <div className="flex h-full items-center justify-center text-sm text-neutral-400">Sin datos registrados aún</div>;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout={layout} margin={{ left: layout === 'vertical' ? 20 : 0, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
        {layout === 'vertical' ? (<><XAxis type="number" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey={xKey} width={130} tick={{ fontSize: 11 }} /></>) : (<><XAxis dataKey={xKey} tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} /></>)}
        <Tooltip formatter={fmt} /><Legend wrapperStyle={{ fontSize: 12 }} />
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name || s.key} fill={s.color || COLORS[i]} radius={[3, 3, 0, 0]} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
export function LineBox({ data, xKey, series }: { data: any[]; xKey: string; series: Serie[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" /><XAxis dataKey={xKey} tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} />
        <Tooltip formatter={fmt} /><Legend wrapperStyle={{ fontSize: 12 }} />
        {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.name || s.key} stroke={s.color || COLORS[i]} strokeWidth={2.5} dot={{ r: 3 }} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
export function ComboBox({ data, xKey, bars, line }: { data: any[]; xKey: string; bars: Serie[]; line: Serie }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" /><XAxis dataKey={xKey} tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} />
        <Tooltip formatter={fmt} /><Legend wrapperStyle={{ fontSize: 12 }} />
        {bars.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name || s.key} fill={s.color || COLORS[i]} radius={[3, 3, 0, 0]} />)}
        <Line type="monotone" dataKey={line.key} name={line.name || line.key} stroke={line.color || '#0f766e'} strokeWidth={2.5} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
export function PieBox({ data }: { data: { name: string; value: number }[] }) {
  if (!data.length) return <div className="flex h-full items-center justify-center text-sm text-neutral-400">Sin datos registrados aún</div>;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={48} outerRadius={85} paddingAngle={2} label={(e: any) => `${Math.round(e.percent * 100)}%`} labelLine={false}>{data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie>
        <Tooltip formatter={fmt} /><Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
