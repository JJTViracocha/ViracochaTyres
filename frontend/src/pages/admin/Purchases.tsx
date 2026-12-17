import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageCheck, Plus, Trash2, Wallet, XCircle } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { purchasesService } from '../../services/purchases.service';
import { productsService } from '../../services/products.service';
import { suppliersService } from '../../services/suppliers.service';
import { warehousesService } from '../../services/warehouses.service';
import { paymentsService } from '../../services/payments.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { PaymentModal } from '../../components/modals/PaymentModal';
import { Field, KV, Loading, PageHeader, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { bs, fdate, fdt, round2, today, uid } from '../../utils/format';
import { landedUnit, purchaseBalance, purchaseTotals, lineNetCur } from '../../utils/calc';
import type { Extras, Purchase, PurchaseItem, Receipt, TireSpec } from '../../types';
import { ReceiptModal } from '../../components/modals/ReceiptModal';
type PurchaseItemDTO = Omit<PurchaseItem, 'id' | 'received' | 'damaged'>;

const ZERO: Extras = { transport: 0, insurance: 0, customs: 0, tariffs: 0, storage: 0, other: 0 };
const EX_LABEL: Record<keyof Extras, string> = { transport: 'Transporte', insurance: 'Seguro', customs: 'Aduana', tariffs: 'Aranceles', storage: 'Almacenamiento', other: 'Otros gastos' };
type Line = PurchaseItemDTO & { key: string };
const blankTire = (): TireSpec => ({ brand: '', model: '', size: '12R22.5', construction: 'Radial', application: 'Mixta', treadMm: 10, overall: 'Bueno', location: '', notes: '' });

function PurchaseForm({ onClose }: { onClose: () => void }) {
  const ui = useUI();
  const { data } = useData(async () => { const [p, s, w, l] = await Promise.all([productsService.list(), suppliersService.list(), warehousesService.list(), warehousesService.locations()]); return { p: p.filter((x) => x.active), s: s.filter((x) => x.active), w: w.filter((x) => x.active), l }; });
  const [h, setH] = useState({ supplierId: '', date: today(), type: 'Local' as 'Local' | 'Importación', currency: 'BOB' as 'BOB' | 'USD', exchangeRate: 6.96, docNumber: '', warehouseId: '', locationId: '', notes: '', country: 'Bolivia' });
  const [extras, setExtras] = useState<Extras>(ZERO); const [lines, setLines] = useState<Line[]>([]); const [addId, setAddId] = useState('');
  const [receiveNow, setReceiveNow] = useState(true); const [paid, setPaid] = useState(0); const [method, setMethod] = useState('Transferencia'); const [busy, setBusy] = useState(false);
  const draft = { items: lines, extras, currency: h.currency, exchangeRate: h.exchangeRate };
  const t = purchaseTotals(draft);
  useEffect(() => { if (h.type === 'Importación') setH((x) => ({ ...x, currency: 'USD' })); else setH((x) => ({ ...x, currency: 'BOB' })); }, [h.type]);
  if (!data) return <Loading />;
  const whId = h.warehouseId || data.w[0]?.id || '';
  const set = (k: string, v: any) => setH((x) => ({ ...x, [k]: v }));
  const upd = (key: string, patch: Partial<Line>) => setLines((l) => l.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const updTire = (key: string, patch: Partial<TireSpec>) => setLines((l) => l.map((x) => { if (x.key !== key) return x; const tire = { ...x.tire!, ...patch }; return { ...x, tire, description: `Llanta usada ${tire.brand} ${tire.model} ${tire.size}`.trim() }; }));
  const addProduct = () => { const p = data.p.find((x) => x.id === addId); if (!p) return; setLines((l) => [...l, { key: uid(), kind: 'qty', productId: p.id, description: p.name, qty: 1, unitCost: round2(p.cost / (h.currency === 'USD' ? h.exchangeRate : 1)), discount: 0 }]); setAddId(''); };
  const addTire = () => setLines((l) => [...l, { key: uid(), kind: 'unit', description: 'Llanta usada', qty: 1, unitCost: 0, discount: 0, tire: blankTire() }]);
  const submit = async () => {
    setBusy(true);
    try { const dto: any = { ...h, warehouseId: whId, locationId: h.locationId || undefined, extras, items: lines.map(({ key, ...r }) => r) }; const p = await purchasesService.create(dto, { receiveNow, paid, method }); ui.success(`Compra ${p.number} registrada${receiveNow ? ' y mercadería recibida en inventario' : ''}`); onClose(); }
    catch (e: any) { ui.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="N° de compra"><input className="input" disabled value="Automático" /></Field>
        <Field label="Proveedor"><select className="input" value={h.supplierId} onChange={(e) => { const s = data.s.find((x) => x.id === e.target.value); setH((x) => ({ ...x, supplierId: e.target.value, country: s?.country || x.country })); }}><option value="">— Seleccione —</option>{data.s.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Fecha"><input type="date" className="input" value={h.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Tipo de adquisición"><select className="input" value={h.type} onChange={(e) => set('type', e.target.value)}><option>Local</option><option>Importación</option></select></Field>
        <Field label="Moneda"><select className="input" value={h.currency} onChange={(e) => set('currency', e.target.value)}><option value="BOB">Bolivianos (Bs)</option><option value="USD">Dólares (USD)</option></select></Field>
        <Field label="Tipo de cambio"><input type="number" step="0.01" className="input" disabled={h.currency === 'BOB'} value={h.currency === 'BOB' ? 1 : h.exchangeRate} onChange={(e) => set('exchangeRate', Number(e.target.value))} /></Field>
        <Field label="Factura / documento"><input className="input" value={h.docNumber} onChange={(e) => set('docNumber', e.target.value)} /></Field>
        <Field label="Depósito de destino"><select className="input" value={whId} onChange={(e) => setH((x) => ({ ...x, warehouseId: e.target.value, locationId: '' }))}>{data.w.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Ubicación de destino" hint="Vacío = ubicación por defecto"><select className="input" value={h.locationId} onChange={(e) => set('locationId', e.target.value)}><option value="">— Automática —</option>{data.l.filter((l) => l.warehouseId === whId && l.active).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></Field>
      </div>
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2"><h4 className="mr-auto text-sm font-semibold">Detalle de la compra</h4>
          <select className="input w-64" value={addId} onChange={(e) => setAddId(e.target.value)}><option value="">Agregar producto…</option>{data.p.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select>
          <button className="btn-outline" disabled={!addId} onClick={addProduct}><Plus className="h-4 w-4" />Producto</button><button className="btn-outline" onClick={addTire}><Plus className="h-4 w-4" />Llanta usada</button></div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm"><thead className="bg-neutral-50 text-xs uppercase text-neutral-500"><tr><th className="p-2 text-left">Producto</th><th className="p-2 w-20">Cant.</th><th className="p-2 w-28">Costo unit. ({h.currency})</th><th className="p-2 w-24">Desc.</th><th className="p-2 text-right">Subtotal</th><th className="p-2 text-right">Costo puesto (Bs/u)</th><th /></tr></thead>
            <tbody className="divide-y">
              {lines.map((l) => (
                <>
                  <tr key={l.key}><td className="p-2">{l.kind === 'unit' ? <span className="font-medium">{l.description} <span className="text-xs text-brand-700">(individual)</span></span> : l.description}</td>
                    <td className="p-2"><input type="number" min={1} disabled={l.kind === 'unit'} className="input" value={l.qty} onChange={(e) => upd(l.key, { qty: Number(e.target.value) })} /></td>
                    <td className="p-2"><input type="number" step="0.01" className="input" value={l.unitCost} onChange={(e) => upd(l.key, { unitCost: Number(e.target.value) })} /></td>
                    <td className="p-2"><input type="number" step="0.01" className="input" value={l.discount} onChange={(e) => upd(l.key, { discount: Number(e.target.value) })} /></td>
                    <td className="p-2 text-right tabular-nums">{round2(lineNetCur(l)).toLocaleString('es-BO')}</td><td className="p-2 text-right tabular-nums text-neutral-500">{round2(landedUnit(draft, l)).toLocaleString('es-BO')}</td>
                    <td className="p-2"><button className="text-red-600" onClick={() => setLines((x) => x.filter((y) => y.key !== l.key))}><Trash2 className="h-4 w-4" /></button></td></tr>
                  {l.kind === 'unit' && l.tire && <tr key={l.key + 't'} className="bg-neutral-50"><td colSpan={7} className="p-2"><div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7">
                    <input className="input" placeholder="Marca" value={l.tire.brand} onChange={(e) => updTire(l.key, { brand: e.target.value })} /><input className="input" placeholder="Modelo" value={l.tire.model} onChange={(e) => updTire(l.key, { model: e.target.value })} />
                    <input className="input" placeholder="Medida" value={l.tire.size} onChange={(e) => updTire(l.key, { size: e.target.value })} /><input type="number" className="input" title="Trilla (mm)" placeholder="Trilla mm" value={l.tire.treadMm} onChange={(e) => updTire(l.key, { treadMm: Number(e.target.value) })} />
                    <select className="input" value={l.tire.overall} onChange={(e) => updTire(l.key, { overall: e.target.value as any })}>{['Excelente', 'Bueno', 'Regular', 'Malo'].map((o) => <option key={o}>{o}</option>)}</select>
                    <select className="input" value={l.tire.application} onChange={(e) => updTire(l.key, { application: e.target.value })}>{['Tracción', 'Direccional', 'Mixta'].map((o) => <option key={o}>{o}</option>)}</select>
                    <input className="input" placeholder="Ubicación" value={l.tire.location} onChange={(e) => updTire(l.key, { location: e.target.value })} /></div></td></tr>}
                </>))}
              {!lines.length && <tr><td colSpan={7} className="p-6 text-center text-neutral-400">Agregue productos o llantas usadas (cada llanta usada se registra individualmente).</td></tr>}
            </tbody></table>
        </div>
      </div>
      {h.type === 'Importación' && (
        <div className="rounded-lg border bg-neutral-50 p-3"><h4 className="mb-2 text-sm font-semibold">Gastos de importación (Bs)</h4>
          <div className="grid gap-3 sm:grid-cols-4"><Field label="País de origen"><input className="input" value={h.country} onChange={(e) => set('country', e.target.value)} /></Field>
            {(Object.keys(EX_LABEL) as (keyof Extras)[]).map((k) => <Field key={k} label={EX_LABEL[k]}><input type="number" min={0} className="input" value={extras[k]} onChange={(e) => setExtras({ ...extras, [k]: Number(e.target.value) })} /></Field>)}</div></div>)}
      {h.type === 'Local' && <Field label="Gastos adicionales de adquisición — transporte (Bs)"><input type="number" min={0} className="input max-w-xs" value={extras.transport} onChange={(e) => setExtras({ ...extras, transport: Number(e.target.value) })} /></Field>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3"><Field label="Observaciones"><textarea rows={2} className="input" value={h.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={receiveNow} onChange={(e) => setReceiveNow(e.target.checked)} />Recibir toda la mercadería ahora (si no, queda pendiente de recepción)</label>
          <div className="grid grid-cols-2 gap-3"><Field label="Pago inicial (Bs)"><input type="number" min={0} className="input" value={paid} onChange={(e) => setPaid(Number(e.target.value))} /></Field><Field label="Forma de pago"><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{['Transferencia', 'Efectivo', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></Field></div></div>
        <div className="rounded-lg bg-neutral-50 p-4"><KV k={`Subtotal (${h.currency})`} v={t.sub.toLocaleString('es-BO', { minimumFractionDigits: 2 })} /><KV k="Subtotal (Bs)" v={bs(t.subBs)} /><KV k="Gastos adicionales (Bs)" v={bs(t.extras)} />
          <div className="mt-2 flex justify-between text-base font-bold"><span>Costo total de adquisición</span><span className="text-brand-700">{bs(t.total)}</span></div><KV k="Saldo por pagar" v={bs(t.total - paid)} /></div>
      </div>
      <div className="flex justify-end gap-2 border-t pt-4"><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={submit}>Registrar compra</button></div>
    </div>
  );
}

export default function Purchases() {
  const {hasPermission} = useAuth();
  const { data, loading } = useData(async () => { const [p, s, pay] = await Promise.all([purchasesService.list(), hasPermission('suppliers.read') ? suppliersService.list() : [], hasPermission('payments.read') ? paymentsService.list() : []]); return { p, s, pay }; });
  const ui = useUI(); const [sp, setSp] = useSearchParams(); const [tab, setTab] = useState('compras');
  const [form, setForm] = useState(hasPermission('purchases.write') && sp.get('nueva') === '1'); const [sel, setSel] = useState<string | null>(null); const [recv, setRecv] = useState(false); const [pay, setPay] = useState(false);
  const [rcpt, setRcpt] = useState<Receipt | null>(null);
  const [rl, setRl] = useState<Record<string, { r: number; d: number }>>({}); const [note, setNote] = useState('');
  useEffect(() => { if (sp.get('nueva')) setSp({}, { replace: true }); }, []);
  const sup = (id: string) => data?.s.find((s) => s.id === id)?.name || '—';
  const cur = data?.p.find((p) => p.id === sel);
  if (loading || !data) return <Loading />;
  const openRecv = (p: Purchase) => { const o: Record<string, { r: number; d: number }> = {}; p.items.forEach((i) => (o[i.id] = { r: i.qty - i.received - i.damaged, d: 0 })); setRl(o); setNote(''); setRecv(true); };
  const doRecv = async () => { try { await purchasesService.receive(cur!.id, Object.entries(rl).map(([itemId, v]) => ({ itemId, received: v.r, damaged: v.d })), note); ui.success('Recepción registrada: inventario actualizado'); setRecv(false); } catch (e: any) { ui.error(e.message); } };
  const doAnnul = async () => { if (await ui.confirm('¿Anular esta compra? El registro histórico se conserva.', { danger: true, ok: 'Anular' })) { try { await purchasesService.annul(cur!.id); ui.success('Compra anulada'); } catch (e: any) { ui.error(e.message); } } };
  const list = data.p.filter((p) => (tab === 'importaciones' ? p.type === 'Importación' : tab === 'recepciones' ? ['Pendiente', 'Parcial'].includes(p.status) : true));
  const cols = [
    { key: 'number', header: 'N°', render: (p: Purchase) => <b>{p.number}</b> }, { key: 'date', header: 'Fecha', render: (p: Purchase) => fdate(p.date) }, { key: 'sup', header: 'Proveedor', value: (p: Purchase) => sup(p.supplierId), render: (p: Purchase) => sup(p.supplierId) },
    { key: 'type', header: 'Tipo', render: (p: Purchase) => <Status value={p.type} /> }, { key: 'doc', header: 'Documento', value: (p: Purchase) => p.docNumber, render: (p: Purchase) => p.docNumber },
    { key: 'total', header: 'Total', align: 'right' as const, value: (p: Purchase) => purchaseTotals(p).total, render: (p: Purchase) => bs(purchaseTotals(p).total) },
    { key: 'bal', header: 'Saldo', align: 'right' as const, value: (p: Purchase) => purchaseBalance(p), render: (p: Purchase) => bs(purchaseBalance(p)) }, { key: 'status', header: 'Estado', render: (p: Purchase) => <Status value={p.status} /> },
  ];
  const payRows = data.pay.filter((p) => p.kind === 'Pago');
  return (
    <>
      <PageHeader title="Compras e importaciones" subtitle="Registro de adquisiciones, recepción de mercadería y pagos a proveedores" actions={<PermissionButton permission="purchases.write" className="btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" />Nueva compra</PermissionButton>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'compras', label: 'Historial de compras', count: data.p.length }, { id: 'importaciones', label: 'Importaciones' }, { id: 'recepciones', label: 'Recepciones pendientes', count: data.p.filter((p) => ['Pendiente', 'Parcial'].includes(p.status)).length }, ...(hasPermission('payments.read') ? [{ id: 'pagos', label: 'Pagos a proveedores' }] : [])]} />
      {tab === 'pagos' ? (
        <DataTable rows={payRows} rowKey={(p) => p.id} searchText={(p) => `${p.refNumber} ${sup(p.partyId)}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={[{ key: 'date', header: 'Fecha', render: (p) => fdt(p.date) }, { key: 'refNumber', header: 'Compra' }, { key: 'party', header: 'Proveedor', value: (p) => sup(p.partyId), render: (p) => sup(p.partyId) }, { key: 'method', header: 'Forma' }, { key: 'amount', header: 'Importe', align: 'right', render: (p) => bs(p.amount) }, { key: 'notes', header: 'Observaciones' }]} />
      ) : (
        <DataTable rows={list} rowKey={(p) => p.id} onRowClick={(p) => setSel(p.id)} searchText={(p) => `${p.number} ${sup(p.supplierId)} ${p.docNumber}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={cols} />
      )}
      <Modal open={form} onClose={() => setForm(false)} size="xl" title="Registrar compra"><PurchaseForm onClose={() => setForm(false)} /></Modal>
      <Modal open={!!cur} onClose={() => setSel(null)} size="lg" title={cur ? `Compra ${cur.number}` : ''}
        footer={cur && cur.status !== 'Anulada' && <>{['Pendiente', 'Parcial'].includes(cur.status) && <PermissionButton permission="purchases.write" className="btn-outline" onClick={() => openRecv(cur)}><PackageCheck className="h-4 w-4" />Recibir mercadería</PermissionButton>}{purchaseBalance(cur) > 0 && <PermissionButton permission="payments.write" className="btn-primary" onClick={() => setPay(true)}><Wallet className="h-4 w-4" />Registrar pago</PermissionButton>}<PermissionButton permission="purchases.write" className="btn-outline text-red-600" onClick={doAnnul}><XCircle className="h-4 w-4" />Anular</PermissionButton></>}>
        {cur && (() => { const t = purchaseTotals(cur); return (
          <div className="space-y-4">
            <div className="grid gap-x-8 sm:grid-cols-2"><div><KV k="Proveedor" v={sup(cur.supplierId)} /><KV k="Fecha" v={fdate(cur.date)} /><KV k="Tipo" v={cur.type} /><KV k="Documento" v={cur.docNumber || '—'} /><KV k="País de origen" v={cur.country} /></div>
              <div><KV k="Estado" v={<Status value={cur.status} />} /><KV k="Moneda / T.C." v={`${cur.currency} / ${cur.exchangeRate}`} /><KV k="Total adquisición" v={bs(t.total)} /><KV k="Pagado" v={bs(cur.paid)} /><KV k="Saldo" v={bs(purchaseBalance(cur))} /></div></div>
            <div className="overflow-x-auto rounded border"><table className="w-full text-sm"><thead className="bg-neutral-50 text-xs uppercase text-neutral-500"><tr><th className="p-2 text-left">Producto</th><th className="p-2 text-right">Pedido</th><th className="p-2 text-right">Recibido</th><th className="p-2 text-right">Dañado</th><th className="p-2 text-right">Pendiente</th><th className="p-2 text-right">Costo ({cur.currency})</th><th className="p-2 text-right">Costo puesto (Bs/u)</th></tr></thead>
              <tbody className="divide-y">{cur.items.map((i) => <tr key={i.id}><td className="p-2">{i.description}</td><td className="p-2 text-right">{i.qty}</td><td className="p-2 text-right">{i.received}</td><td className={`p-2 text-right ${i.damaged ? 'font-semibold text-red-600' : ''}`}>{i.damaged}</td><td className="p-2 text-right">{i.qty - i.received - i.damaged}</td><td className="p-2 text-right">{i.unitCost.toLocaleString('es-BO')}</td><td className="p-2 text-right">{round2(landedUnit(cur, i)).toLocaleString('es-BO')}</td></tr>)}</tbody></table></div>
            <div className="grid gap-x-8 sm:grid-cols-2"><div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Costo de adquisición</h4><KV k="Subtotal (Bs)" v={bs(t.subBs)} />{(Object.keys(EX_LABEL) as (keyof Extras)[]).filter((k) => cur.extras[k] > 0).map((k) => <KV key={k} k={EX_LABEL[k]} v={bs(cur.extras[k])} />)}<KV k="Total" v={bs(t.total)} /></div>
              <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Recepciones</h4>{cur.receptions.length ? cur.receptions.map((r, i) => <p key={i} className="border-b py-1 text-sm">{fdt(r.date)} — {r.lines.reduce((a, l) => a + l.received, 0)} recibidas, {r.lines.reduce((a, l) => a + l.damaged, 0)} dañadas{r.note ? ` · ${r.note}` : ''}</p>) : <p className="text-sm text-neutral-400">Sin recepciones</p>}</div></div>
          </div>); })()}
      </Modal>
      <Modal open={recv} onClose={() => setRecv(false)} size="lg" title="Recepción de mercadería" footer={<><button className="btn-outline" onClick={() => setRecv(false)}>Cancelar</button><PermissionButton permission="purchases.write" className="btn-primary" onClick={doRecv}>Confirmar recepción</PermissionButton></>}>
        {cur && <div className="space-y-3"><p className="text-sm text-neutral-500">Registre lo recibido en buen estado y lo dañado. Lo no recibido queda pendiente (recepción parcial).</p>
          <table className="w-full text-sm"><thead className="text-xs uppercase text-neutral-500"><tr><th className="text-left">Producto</th><th className="w-20">Pend.</th><th className="w-24">Recibe</th><th className="w-24">Dañadas</th></tr></thead><tbody className="divide-y">{cur.items.filter((i) => i.qty - i.received - i.damaged > 0).map((i) => <tr key={i.id}><td className="py-1.5">{i.description}</td><td className="text-center">{i.qty - i.received - i.damaged}</td>
            <td><input type="number" min={0} className="input" value={rl[i.id]?.r ?? 0} onChange={(e) => setRl({ ...rl, [i.id]: { ...rl[i.id], r: Number(e.target.value) } })} /></td><td><input type="number" min={0} className="input" value={rl[i.id]?.d ?? 0} onChange={(e) => setRl({ ...rl, [i.id]: { ...rl[i.id], d: Number(e.target.value) } })} /></td></tr>)}</tbody></table>
          <Field label="Observaciones / diferencias"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
      </Modal>
      {cur && <PaymentModal open={pay} onClose={() => setPay(false)} title={`Pago a proveedor · ${cur.number}`} balance={purchaseBalance(cur)} onSubmit={async (a, m, n) => { try { const r = await paymentsService.register('purchase', cur.id, a, m, n); ui.success(`Pago registrado · ${r.receipt.number}`); setPay(false); setRcpt(r.receipt); } catch (e: any) { ui.error(e.message); } }} />}
      <ReceiptModal receipt={rcpt} onClose={() => setRcpt(null)} />
    </>
  );
}
