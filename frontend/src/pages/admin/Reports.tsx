import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';
import { FileDown, FileText } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { ReportDef, ReportFilters, reportsService } from '../../services/reports.service';
import { productsService } from '../../services/products.service';
import { customersService } from '../../services/customers.service';
import { suppliersService } from '../../services/suppliers.service';
import { exportReportPdf } from '../../utils/pdf';
import { Empty, Field, Loading, PageHeader } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { addDays, today } from '../../utils/format';

export default function Reports() {
  const { data, loading, error } = useData(reportsService.list);
  if (loading) return <Loading />;
  if (!data?.length) return <p>{error || 'No hay reportes disponibles para su perfil.'}</p>;
  return <ReportPanel reports={data} />;
}

function ReportPanel({ reports }: { reports: ReportDef[] }) {
  const { hasPermission } = useAuth();
  const ui = useUI(); const [id, setId] = useState(reports[0].id); const [f, setF] = useState<ReportFilters>({ from: addDays(today(), -180), to: today() }); const [busy, setBusy] = useState(false);
  const { data: opts } = useData(async () => { const [p, c, s] = await Promise.all([hasPermission('products.read') ? productsService.list() : [], hasPermission('customers.read') ? customersService.list() : [], hasPermission('suppliers.read') ? suppliersService.list() : []]); return { p, c, s }; });
  const key = JSON.stringify([id, f]);
  const result = useData(async () => {
    try { return { key, rep: await reportsService.run(id, f) }; }
    catch (e: any) { return { key, error: String(e.message) }; }
  }, [key]);
  const loading = result.data?.key !== key;
  const { rep, error } = result.data ?? {};
  const def = reports.find((r) => r.id === id)!; const has = (k: any) => def.filters.includes(k);
  const set = (k: keyof ReportFilters, v: string) => setF((x) => ({ ...x, [k]: v || undefined }));
  const text = () => [has('dates') && `Del ${f.from || '—'} al ${f.to || '—'}`, has('category') && f.category && `Categoría: ${f.category}`, has('product') && f.productId && `Producto: ${opts?.p.find((p) => p.id === f.productId)?.name}`, has('customer') && f.customerId && `Cliente: ${opts?.c.find((p) => p.id === f.customerId)?.name}`, has('supplier') && f.supplierId && `Proveedor: ${opts?.s.find((p) => p.id === f.supplierId)?.name}`].filter(Boolean).join(' · ');
  const pdf = async () => { if (!rep) return; setBusy(true); try { await exportReportPdf(rep, text()); ui.success('PDF generado y descargado'); } catch (e: any) { ui.error('No se pudo generar el PDF: ' + e.message); } finally { setBusy(false); } };
  return (
    <>
      <PageHeader title="Reportes" subtitle="Consulte y descargue reportes formales en PDF" actions={<button className="btn-primary" disabled={busy || loading || !rep} onClick={pdf}><FileDown className="h-4 w-4" />Descargar PDF</button>} />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="card max-h-48 lg:max-h-[75vh] overflow-y-auto p-2">{reports.map((r, i) => <button key={r.id} onClick={() => { setId(r.id); setF({ from: addDays(today(), -180), to: today() }); }} className={`flex w-full items-start gap-2 rounded px-3 py-2 text-left text-sm ${id === r.id ? 'bg-brand-700 text-white' : 'hover:bg-neutral-100'}`}><FileText className="mt-0.5 h-4 w-4 shrink-0" /><span><span className="font-medium">{i + 1}. {r.title}</span><span className={`block text-xs ${id === r.id ? 'text-brand-100' : 'text-neutral-500'}`}>{r.description}</span></span></button>)}</div>
        <div className="min-w-0 space-y-3">
          {error && <p role="alert" className="text-red-700">{error}</p>}
          {!!def.filters.length && <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {has('dates') && <><Field label="Desde"><input type="date" className="input" value={f.from || ''} onChange={(e) => set('from', e.target.value)} /></Field><Field label="Hasta"><input type="date" className="input" value={f.to || ''} onChange={(e) => set('to', e.target.value)} /></Field></>}
            {has('category') && <Field label="Categoría"><select className="input" value={f.category || ''} onChange={(e) => set('category', e.target.value)}><option value="">Todas</option>{['Llanta nueva', 'Llanta usada', 'Aro', 'Cámara', 'Ponchillo', 'Accesorio'].map((c) => <option key={c}>{c}</option>)}</select></Field>}
            {has('product') && <Field label="Producto"><select className="input" value={f.productId || ''} onChange={(e) => set('productId', e.target.value)}><option value="">Todos</option>{opts?.p.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            {has('customer') && <Field label="Cliente"><select className="input" value={f.customerId || ''} onChange={(e) => set('customerId', e.target.value)}><option value="">Todos</option>{opts?.c.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            {has('supplier') && <Field label="Proveedor"><select className="input" value={f.supplierId || ''} onChange={(e) => set('supplierId', e.target.value)}><option value="">Todos</option>{opts?.s.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}</div>}
          {error ? null : loading || !rep ? <Loading /> : (
            <div className="card overflow-hidden"><div className="border-b p-3"><h2 className="font-semibold">{rep.title}</h2><p className="text-xs text-neutral-500">{rep.rows.length} registro(s){text() ? ' · ' + text() : ''}</p></div>
              <div className="max-h-[60vh] overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-neutral-50 text-xs uppercase text-neutral-500"><tr>{rep.columns.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2 text-left">{c}</th>)}</tr></thead>
                <tbody className="divide-y">{rep.rows.map((r, i) => <tr key={i} className="hover:bg-neutral-50">{r.map((v, j) => <td key={j} className={`px-3 py-2 ${typeof v === 'number' ? 'text-right tabular-nums' : ''}`}>{typeof v === 'number' && !Number.isInteger(v) ? v.toLocaleString('es-BO', { minimumFractionDigits: 2 }) : v}</td>)}</tr>)}</tbody>
                {rep.totals && <tfoot className="sticky bottom-0 bg-neutral-100 font-semibold"><tr>{rep.totals.map((v, j) => <td key={j} className={`px-3 py-2 ${typeof v === 'number' ? 'text-right' : ''}`}>{typeof v === 'number' && !Number.isInteger(v) ? v.toLocaleString('es-BO', { minimumFractionDigits: 2 }) : v}</td>)}</tr></tfoot>}</table>
                {!rep.rows.length && <Empty text="Sin datos para los filtros seleccionados" />}</div></div>)}
        </div>
      </div>
    </>
  );
}
