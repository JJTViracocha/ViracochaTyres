import { ReactNode, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Empty } from '../common/ui';

export interface Column<T> { key: string; header: string; render?: (r: T) => ReactNode; value?: (r: T) => string | number; align?: 'right' | 'center'; sortable?: boolean; className?: string }
interface Props<T> { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; searchText?: (r: T) => string; onRowClick?: (r: T) => void; pageSize?: number; toolbar?: ReactNode; empty?: string; defaultSort?: { key: string; dir: 'asc' | 'desc' }; footer?: ReactNode; rowClass?: (r: T) => string }

export function DataTable<T>({ columns, rows, rowKey, searchText, onRowClick, pageSize = 10, toolbar, empty, defaultSort, footer, rowClass }: Props<T>) {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sort, setSort] = useState(defaultSort);
  const filtered = useMemo(() => {
    let r = rows;
    if (q && searchText) { const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const s = normalize(q); r = r.filter((x) => normalize(searchText(x)).includes(s)); }
    if (sort) {
      const c = columns.find((x) => x.key === sort.key);
      if (c) { const g = (x: T) => (c.value ? c.value(x) : (x as any)[c.key]); r = [...r].sort((a, b) => { const A = g(a), B = g(b); const cmp = typeof A === 'number' && typeof B === 'number' ? A - B : String(A ?? '').localeCompare(String(B ?? ''), 'es', { numeric: true }); return sort.dir === 'asc' ? cmp : -cmp; }); }
    }
    return r;
  }, [rows, q, sort, columns, searchText]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = filtered.slice((cur - 1) * pageSize, cur * pageSize);
  const toggle = (c: Column<T>) => { if (c.sortable === false) return; setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'asc' })); };
  return (
    <div className="card overflow-hidden">
      {(searchText || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 p-3">
          {searchText && (<div className="relative min-w-0 w-full sm:flex-1 sm:max-w-xs"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" /><input type="search" aria-label="Buscar en la tabla" className="input pl-8" placeholder="Buscar…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>)}
          {toolbar}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>{columns.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={`whitespace-nowrap px-3 py-2.5 font-semibold ${c.sortable === false ? '' : 'cursor-pointer select-none hover:text-neutral-800'} ${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}`}>
                {c.sortable === false || !c.header ? c.header : <button type="button" onClick={() => toggle(c)} className="inline-flex items-center gap-1 uppercase">{c.header}{sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</button>}
              </th>))}</tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {slice.map((r) => (
              <tr key={rowKey(r)} tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={e => { if (e.target === e.currentTarget && e.key === 'Enter') onRowClick?.(r); }} onClick={() => onRowClick?.(r)} className={`${onRowClick ? 'cursor-pointer' : ''} hover:bg-brand-50/40 ${rowClass?.(r) || ''}`}>
                {columns.map((c) => (<td key={c.key} className={`px-3 py-2.5 ${c.align === 'right' ? 'text-right tabular-nums' : c.align === 'center' ? 'text-center' : ''} ${c.className || ''}`}>{c.render ? c.render(r) : String((r as any)[c.key] ?? '')}</td>))}
              </tr>))}
          </tbody>
          {footer}
        </table>
        {!slice.length && <Empty text={q.trim() ? 'No hay coincidencias. Prueba con otro término.' : empty} />}
      </div>
      <div className="flex flex-wrap gap-2 items-center justify-between border-t border-neutral-200 px-3 py-2 text-xs text-neutral-500">
        <span aria-live="polite">{filtered.length} registro(s)</span>
        <div className="flex items-center gap-2">
          <button className="btn-outline btn-sm" aria-label="Página anterior" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><ChevronLeft className="h-3.5 w-3.5" /></button>
          <span>Página {cur} de {pages}</span>
          <button className="btn-outline btn-sm" aria-label="Página siguiente" disabled={cur >= pages} onClick={() => setPage(cur + 1)}><ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}
