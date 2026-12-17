import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Plus, Printer, Trash2, Undo2, Wallet, XCircle } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { salesService } from '../../services/sales.service';
import { productsService, usedTiresService } from '../../services/products.service';
import { customersService } from '../../services/customers.service';
import { warehousesService } from '../../services/warehouses.service';
import { paymentsService } from '../../services/payments.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { PaymentModal } from '../../components/modals/PaymentModal';
import { Field, KV, Loading, PageHeader, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { bs, fdate, fdt, round2, uid } from '../../utils/format';
import { saleBalance, saleLineNet } from '../../utils/calc';
import { COMPANY } from '../../utils/company';
import type { Product, Receipt, Sale } from '../../types';
import { ReceiptModal } from '../../components/modals/ReceiptModal';
import { receiptsService } from '../../services/payments.service';

interface Line { key: string; kind: 'unit' | 'qty'; refId: string; qty: number; price: number; discount: number }

function SaleForm({ onClose, onDone }: { onClose: () => void; onDone: (s: Sale) => void }) {
  const ui = useUI();
  const { data } = useData(async () => { const [p, u, c, w] = await Promise.all([productsService.list(), usedTiresService.list(), customersService.list(), warehousesService.list()]); return { p: p.filter((x) => x.active), u: u.filter((t) => t.active && t.status === 'Disponible'), c: c.filter((x) => x.active), w: w.filter((x) => x.active) }; });
  const [h, setH] = useState({ customerId: '', type: 'Contado' as Sale['type'], warehouseId: '', payMethod: 'Efectivo', notes: '' });
  const [lines, setLines] = useState<Line[]>([]); const [add, setAdd] = useState(''); const [disc, setDisc] = useState(0); const [paid, setPaid] = useState<number | null>(null); const [busy, setBusy] = useState(false);
  if (!data) return <Loading />;
  const whId = h.warehouseId || data.w[0]?.id || '';
  const pStock = (p: Product) => p.stockByLocation.filter((l) => l.warehouseId === whId).reduce((a, l) => a + l.available, 0);
  const prodsW = data.p.filter((p) => pStock(p) > 0); const tiresW = data.u.filter((t) => t.warehouseId === whId);
  const info = (l: Line) => { if (l.kind === 'unit') { const t = tiresW.find((x) => x.id === l.refId); return { name: t ? `${t.code} · ${t.brand} ${t.model} ${t.size} (trilla ${t.treadMm} mm)` : '—', sug: t?.price || 0, cost: t?.purchasePrice || 0, max: 1 }; } const p = prodsW.find((x) => x.id === l.refId); return { name: p ? `${p.code} · ${p.name}` : '—', sug: p?.price || 0, cost: p?.cost || 0, max: p ? pStock(p) : 0 }; };
  const sub = lines.reduce((a, l) => a + saleLineNet(l), 0); const total = round2(Math.max(0, sub - disc)); const payNow = paid === null ? total : paid;
  const profit = round2(lines.reduce((a, l) => a + saleLineNet(l) - info(l).cost * l.qty, 0) - disc);
  const addLine = () => {
    if (!add) return; const [k, id] = add.split(':'); if (lines.some((l) => l.refId === id)) { ui.error('Ese producto ya está en la venta; modifique su cantidad'); return; }
    const sug = k === 'u' ? tiresW.find((x) => x.id === id)!.price : prodsW.find((x) => x.id === id)!.price;
    setLines([...lines, { key: uid(), kind: k === 'u' ? 'unit' : 'qty', refId: id, qty: 1, price: sug, discount: 0 }]); setAdd('');
  };
  const upd = (key: string, patch: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const submit = async () => {
    if (lines.some(l => l.discount > l.price * l.qty)) { ui.error('El descuento supera el importe de la línea'); return; }
    setBusy(true);
    try { const s = await salesService.create({ ...h, warehouseId: whId, discount: disc, items: lines.map(({ key, ...r }) => r), paid: Math.min(payNow, total) }); ui.success(`Venta ${s.number} registrada. Inventario actualizado.`); onDone(s); }
    catch (e: any) { ui.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="N° de venta"><input className="input" disabled value="Automático" /></Field><Field label="Fecha y hora"><input className="input" disabled value={fdt(new Date().toISOString().slice(0, 10) + 'T' + new Date().toTimeString().slice(0, 5))} /></Field>
        <Field label="Cliente"><select className="input" value={h.customerId} onChange={(e) => setH({ ...h, customerId: e.target.value })}><option value="">— Seleccione —</option>{data.c.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Tipo de venta"><select className="input" value={h.type} onChange={(e) => setH({ ...h, type: e.target.value as any })}><option>Contado</option><option>Crédito</option><option>Mayorista</option></select></Field>
        <Field label="Depósito"><select className="input" value={whId} onChange={(e) => { setH({ ...h, warehouseId: e.target.value }); setLines([]); }}>{data.w.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Forma de pago"><select className="input" value={h.payMethod} onChange={(e) => setH({ ...h, payMethod: e.target.value })}>{['Efectivo', 'Transferencia', 'QR', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Observaciones" span={2}><input className="input" value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} /></Field>
      </div>
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2"><h4 className="mr-auto text-sm font-semibold">Detalle</h4>
          <select className="input w-80 max-w-full" value={add} onChange={(e) => setAdd(e.target.value)}><option value="">Seleccione producto o llanta usada…</option>
            <optgroup label="Llantas usadas (unidad individual)">{tiresW.map((t) => <option key={t.id} value={'u:' + t.id}>{t.code} · {t.brand} {t.model} {t.size} · {t.treadMm} mm · {bs(t.price)}</option>)}</optgroup>
            <optgroup label="Productos (por cantidad)">{prodsW.map((p) => <option key={p.id} value={'p:' + p.id}>{p.code} · {p.name} · stock {pStock(p)} · {bs(p.price)}</option>)}</optgroup></select>
          <button className="btn-outline" disabled={!add} onClick={addLine}><Plus className="h-4 w-4" />Agregar</button></div>
        <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-neutral-50 text-xs uppercase text-neutral-500"><tr><th className="p-2 text-left">Producto</th><th className="w-20 p-2">Cant.</th><th className="p-2 text-right">P. sugerido</th><th className="w-32 p-2">P. negociado</th><th className="w-24 p-2">Desc.</th><th className="p-2 text-right">Subtotal</th><th /></tr></thead>
          <tbody className="divide-y">{lines.map((l) => { const i = info(l); const low = l.price < i.cost; return (
            <Fragment key={l.key}><tr className={low ? 'bg-red-50' : ''}><td className="p-2">{i.name}</td>
              <td className="p-2"><input type="number" min={1} max={i.max} disabled={l.kind === 'unit'} className="input" value={l.qty} onChange={(e) => upd(l.key, { qty: Number(e.target.value) })} /></td>
              <td className="p-2 text-right tabular-nums">{bs(i.sug)}</td><td className="p-2"><input type="number" step="0.01" min={0} className="input" value={l.price} onChange={(e) => upd(l.key, { price: Number(e.target.value) })} /></td>
              <td className="p-2"><input type="number" step="0.01" min={0} className="input" value={l.discount} onChange={(e) => upd(l.key, { discount: Number(e.target.value) })} /></td>
              <td className="p-2 text-right font-medium tabular-nums">{bs(saleLineNet(l))}</td><td className="p-2"><button className="text-red-600" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><Trash2 className="h-4 w-4" /></button></td></tr>
              {(low || l.qty > i.max) && <tr className="bg-red-50"><td colSpan={7} className="px-2 pb-2 text-xs font-semibold text-red-700"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />{l.qty > i.max ? `Cantidad superior a la existencia disponible (${i.max}). ` : ''}{low ? `Precio negociado por debajo del costo (${bs(i.cost)}).` : ''}</td></tr>}</Fragment>); })}
            {!lines.length && <tr><td colSpan={7} className="p-6 text-center text-neutral-400">Agregue productos a la venta.</td></tr>}</tbody></table></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="space-y-3"><Field label="Descuento general (Bs)"><input type="number" min={0} className="input max-w-xs" value={disc} onChange={(e) => setDisc(Number(e.target.value))} /></Field>
        <Field label={`Pago recibido ahora (Bs) — ${h.type === 'Crédito' ? 'venta a crédito' : 'por defecto el total'}`}><input type="number" min={0} className="input max-w-xs" value={payNow} onChange={(e) => setPaid(Number(e.target.value))} /></Field></div>
        <div className="rounded-lg bg-neutral-50 p-4"><KV k="Subtotal" v={bs(sub)} /><KV k="Descuento general" v={bs(disc)} /><div className="flex justify-between py-1.5 text-base font-bold"><span>Total</span><span className="text-brand-700">{bs(total)}</span></div><KV k="Total pagado" v={bs(Math.min(payNow, total))} /><KV k="Saldo pendiente" v={bs(Math.max(0, total - payNow))} /><KV k="Utilidad estimada" v={<span className={profit < 0 ? 'text-red-600' : 'text-emerald-700'}>{bs(profit)}</span>} /></div></div>
      <div className="flex justify-end gap-2 border-t pt-4"><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy || !lines.length} onClick={submit}>Confirmar venta</button></div>
    </div>
  );
}

export default function Sales() {
  const {hasPermission} = useAuth();
  const { data, loading } = useData(async () => { const [s, c, r, w, pay] = await Promise.all([salesService.list(), hasPermission('customers.read') ? customersService.list() : [], salesService.returns(), salesService.warranties(), hasPermission('payments.read') ? paymentsService.list() : []]); return { s, c, r, w, pay }; });
  const ui = useUI(); const [sp, setSp] = useSearchParams(); const [tab, setTab] = useState('ventas'); const [form, setForm] = useState(hasPermission('sales.write') && sp.get('nueva') === '1');
  const [sel, setSel] = useState<string | null>(null); const [receipt, setReceipt] = useState<string | null>(null); const [pay, setPay] = useState(false); const [ret, setRet] = useState(false);
  const [rItem, setRItem] = useState(''); const [rQty, setRQty] = useState(1); const [rReason, setRReason] = useState(''); const [rcpt, setRcpt] = useState<Receipt | null>(null);
  useEffect(() => { if (sp.get('nueva')) setSp({}, { replace: true }); }, []);
  if (loading || !data) return <Loading />;
  const cn = (id: string) => data.c.find((c) => c.id === id)?.name || '—';
  const cur = data.s.find((s) => s.id === sel); const rec = data.s.find((s) => s.id === receipt);
  const list = data.s.filter((s) => (tab === 'pendientes' ? s.status === 'Pendiente' : tab === 'anuladas' ? s.status === 'Anulada' : true));
  const annul = async () => { const reason = 'Anulada por el usuario'; if (await ui.confirm(`¿Anular la venta ${cur!.number}? Se restituye el inventario y se conserva el registro.`, { danger: true, ok: 'Anular venta' })) { try { await salesService.annul(cur!.id, reason); ui.success('Venta anulada'); } catch (e: any) { ui.error(e.message); } } };
  const doReturn = async () => { try { await salesService.createReturn({ saleId: cur!.id, itemId: rItem, qty: rQty, reason: rReason || 'Sin motivo' }); ui.success('Devolución registrada'); setRet(false); } catch (e: any) { ui.error(e.message); } };
  return (
    <>
      <PageHeader title="Ventas" subtitle="Registro de ventas, cobros, devoluciones y garantías" actions={<PermissionButton permission="sales.write" className="btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" />Nueva venta</PermissionButton>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'ventas', label: 'Historial', count: data.s.length }, { id: 'pendientes', label: 'Pendientes de cobro', count: data.s.filter((s) => s.status === 'Pendiente').length }, { id: 'anuladas', label: 'Anuladas', count: data.s.filter((s) => s.status === 'Anulada').length }, { id: 'devoluciones', label: 'Devoluciones', count: data.r.length }, { id: 'garantias', label: 'Garantías', count: data.w.length }]} />
      {tab === 'devoluciones' ? (
        <DataTable rows={data.r} rowKey={(r) => r.id} searchText={(r) => `${r.saleNumber} ${r.description}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={[{ key: 'number', header: 'N°' }, { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) }, { key: 'saleNumber', header: 'Venta original' }, { key: 'description', header: 'Producto' }, { key: 'qty', header: 'Cant.', align: 'right' }, { key: 'amount', header: 'Importe', align: 'right', render: (r) => bs(r.amount) }, { key: 'reason', header: 'Motivo' }, { key: 'resolution', header: 'Resolución', render: (r) => <Status value={r.resolution === 'Pendiente de revisión' ? 'En revisión' : r.resolution === 'Reingresado' ? 'Disponible' : 'Dañada'} /> },
          { key: '_a', header: '', sortable: false, render: (r) => r.resolution === 'Pendiente de revisión' ? <div className="flex gap-1"><PermissionButton permission="sales.write" className="btn-outline btn-sm" onClick={async () => { if (await ui.confirm('¿Reingresar la mercadería al inventario tras la revisión?')) { try { await salesService.reviewReturn(r.id, 'Reingresado'); ui.success('Reingresado a inventario'); } catch (e: any) { ui.error(e.message); } } }}>Reingresar</PermissionButton><PermissionButton permission="sales.write" className="btn-outline btn-sm text-red-600" onClick={async () => { if (await ui.confirm('¿Descartar la mercadería devuelta? No volverá al inventario.', { danger: true, ok: 'Descartar' })) { try { await salesService.reviewReturn(r.id, 'Descartado'); ui.success('Devolución descartada'); } catch (e: any) { ui.error(e.message); } } }}>Descartar</PermissionButton></div> : null }]} />
      ) : tab === 'garantias' ? (
        <DataTable rows={data.w} rowKey={(r) => r.id} searchText={(r) => `${r.saleNumber} ${r.description} ${r.code}`} defaultSort={{ key: 'expires', dir: 'desc' }} columns={[{ key: 'saleNumber', header: 'Venta' }, { key: 'cust', header: 'Cliente', value: (r) => cn(r.customerId), render: (r) => cn(r.customerId) }, { key: 'description', header: 'Producto' }, { key: 'startsAt', header: 'Inicio', render: (r) => fdate(r.startsAt) }, { key: 'expires', header: 'Vence', render: (r) => fdate(r.expires) }, { key: 'status', header: 'Estado', render: (r) => <Status value={r.status} /> },
          { key: '_a', header: '', sortable: false, render: (r) => r.status === 'Vigente' ? <PermissionButton permission="sales.write" className="btn-outline btn-sm" onClick={async () => { if (await ui.confirm('¿Registrar un reclamo de garantía?')) { await salesService.claimWarranty(r.id); ui.success('Reclamo registrado'); } }}>Reclamar</PermissionButton> : null }]} />
      ) : (
        <DataTable rows={list} rowKey={(s) => s.id} onRowClick={(s) => setSel(s.id)} searchText={(s) => `${s.number} ${cn(s.customerId)}`} defaultSort={{ key: 'date', dir: 'desc' }}
          columns={[{ key: 'number', header: 'N°', render: (s) => <b>{s.number}</b> }, { key: 'date', header: 'Fecha', render: (s) => fdt(s.date) }, { key: 'cust', header: 'Cliente', value: (s) => cn(s.customerId), render: (s) => cn(s.customerId) }, { key: 'type', header: 'Tipo' },
            { key: 'total', header: 'Total', align: 'right', render: (s) => bs(s.total - s.returned) }, { key: 'paid', header: 'Pagado', align: 'right', render: (s) => bs(s.paid) }, { key: 'bal', header: 'Saldo', align: 'right', value: (s) => saleBalance(s), render: (s) => (s.status === 'Anulada' ? '—' : bs(saleBalance(s))) }, { key: 'status', header: 'Estado', render: (s) => <Status value={s.status} /> }]} />
      )}
      <Modal open={form} onClose={() => setForm(false)} size="xl" title="Registrar venta"><SaleForm onClose={() => setForm(false)} onDone={(s) => { setForm(false); setReceipt(s.id); }} /></Modal>
      <Modal open={!!cur} onClose={() => setSel(null)} size="lg" title={cur ? `Venta ${cur.number}` : ''}
        footer={cur && <><button className="btn-outline" onClick={() => { setReceipt(cur.id); }}><Printer className="h-4 w-4" />Comprobante</button>{cur.status !== 'Anulada' && <>{saleBalance(cur) > 0 && <PermissionButton permission="payments.write" className="btn-primary" onClick={() => setPay(true)}><Wallet className="h-4 w-4" />Registrar pago</PermissionButton>}<PermissionButton permission="sales.write" className="btn-outline" onClick={() => { setRItem(cur.items.find((i) => i.qty > i.returned)?.id || ''); setRQty(1); setRReason(''); setRet(true); }}><Undo2 className="h-4 w-4" />Devolución</PermissionButton><PermissionButton permission="sales.write" className="btn-outline text-red-600" onClick={annul}><XCircle className="h-4 w-4" />Anular</PermissionButton></>}</>}>
        {cur && <div className="space-y-4"><div className="grid gap-x-8 sm:grid-cols-2"><div><KV k="Cliente" v={cn(cur.customerId)} /><KV k="Fecha" v={fdt(cur.date)} /><KV k="Tipo" v={cur.type} /><KV k="Forma de pago" v={cur.payMethod} /></div>
          <div><KV k="Estado" v={<Status value={cur.status} />} /><KV k="Total" v={bs(cur.total)} /><KV k="Devuelto" v={bs(cur.returned)} /><KV k="Pagado" v={bs(cur.paid)} /><KV k="Saldo" v={cur.status === 'Anulada' ? '—' : bs(saleBalance(cur))} /></div></div>
          <table className="w-full text-sm"><thead className="bg-neutral-50 text-xs uppercase text-neutral-500"><tr><th className="p-2 text-left">Producto</th><th className="p-2 text-right">Cant.</th><th className="p-2 text-right">Precio</th><th className="p-2 text-right">Subtotal</th><th className="p-2 text-right">Devuelto</th></tr></thead><tbody className="divide-y">{cur.items.map((i) => <tr key={i.id}><td className="p-2">{i.description}<div className="text-xs text-neutral-400">{i.code}</div></td><td className="p-2 text-right">{i.qty}</td><td className="p-2 text-right">{bs(i.price)}</td><td className="p-2 text-right">{bs(saleLineNet(i))}</td><td className="p-2 text-right">{i.returned}</td></tr>)}</tbody></table>
          <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Pagos registrados</h4>{data.pay.filter((p) => p.refType === 'sale' && p.refId === cur.id).map((p) => <p key={p.id} className={`border-b py-1 text-sm ${p.voided ? 'text-neutral-400 line-through' : ''}`}>{fdt(p.date)} · {p.kind} · {p.method} · <b>{bs(p.amount)}</b> {p.notes && `· ${p.notes}`} {p.receiptId && <button className="ml-1 text-brand-700 underline" onClick={async () => setRcpt(await receiptsService.get(p.receiptId!))}>{p.receiptNumber}</button>}</p>)}</div></div>}
      </Modal>
      {cur && <PaymentModal open={pay} onClose={() => setPay(false)} title={`Cobro · ${cur.number}`} balance={saleBalance(cur)} onSubmit={async (a, m, n) => { try { const r = await paymentsService.register('sale', cur.id, a, m, n); ui.success(`Pago registrado · ${r.receipt.number}`); setPay(false); setRcpt(r.receipt); } catch (e: any) { ui.error(e.message); } }} />}
      <ReceiptModal receipt={rcpt} onClose={() => setRcpt(null)} />
      <Modal open={ret} onClose={() => setRet(false)} size="sm" title="Devolución de venta" footer={<><button className="btn-outline" onClick={() => setRet(false)}>Cancelar</button><PermissionButton permission="sales.write" className="btn-primary" onClick={doReturn}>Registrar devolución</PermissionButton></>}>
        {cur && <div className="space-y-3"><Field label="Producto de la venta original"><select className="input" value={rItem} onChange={(e) => setRItem(e.target.value)}>{cur.items.filter((i) => i.qty > i.returned).map((i) => <option key={i.id} value={i.id}>{i.description} (máx. {i.qty - i.returned})</option>)}</select></Field>
          <Field label="Cantidad"><input type="number" min={1} className="input" value={rQty} onChange={(e) => setRQty(Number(e.target.value))} /></Field><Field label="Motivo"><input className="input" value={rReason} onChange={(e) => setRReason(e.target.value)} /></Field></div>}
      </Modal>
      <Modal open={!!rec} onClose={() => setReceipt(null)} size="md" title="Comprobante de venta" footer={<><button className="btn-outline" onClick={() => setReceipt(null)}>Cerrar</button><button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button></>}>
        {rec && <div id="print-area" className="text-sm"><div className="flex items-center gap-3 border-b-2 border-brand-700 pb-3"><img src={COMPANY.logo} className="h-16 w-16 object-cover" /><div><p className="text-xl font-extrabold text-brand-700">ViracochaTyres</p><p className="text-xs">{COMPANY.slogan}</p><p className="text-xs text-neutral-500">{COMPANY.address} · {COMPANY.phone}</p></div><div className="ml-auto text-right"><p className="font-bold">COMPROBANTE DE VENTA</p><p>{rec.number}</p><p className="text-xs">{fdt(rec.date)}</p></div></div>
          <p className="mt-3">Cliente: <b>{cn(rec.customerId)}</b> · Forma de pago: {rec.payMethod} · Estado: {rec.status}</p>
          <table className="mt-3 w-full"><thead className="border-b text-left text-xs uppercase"><tr><th className="py-1">Descripción</th><th className="text-right">Cant.</th><th className="text-right">P. unit.</th><th className="text-right">Subtotal</th></tr></thead><tbody>{rec.items.map((i) => <tr key={i.id} className="border-b"><td className="py-1">{i.description} <span className="text-xs text-neutral-500">[{i.code}]</span></td><td className="text-right">{i.qty}</td><td className="text-right">{bs(i.price)}</td><td className="text-right">{bs(saleLineNet(i))}</td></tr>)}</tbody></table>
          <div className="mt-3 ml-auto w-60"><KV k="Descuento general" v={bs(rec.discount)} /><KV k="TOTAL" v={bs(rec.total)} /><KV k="Pagado" v={bs(rec.paid)} /><KV k="Saldo" v={bs(saleBalance(rec))} /></div><p className="mt-6 text-center text-xs text-neutral-500">Gracias por su compra. Documento de demostración sin validez fiscal.</p></div>}
      </Modal>
    </>
  );
}
