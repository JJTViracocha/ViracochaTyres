import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { useEffect, useState } from 'react';
import { Check, FileDown, Pencil, Plus, Printer, ShoppingCart, Trash2, XCircle } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { quotationsService } from '../../services/quotations.service';
import { productsService, usedTiresService } from '../../services/products.service';
import { customersService } from '../../services/customers.service';
import { warehousesService } from '../../services/warehouses.service';

import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { Field, KV, Loading, PageHeader, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { addDays, bs, fdate, round2, today, uid } from '../../utils/format';
import { COMPANY } from '../../utils/company';
import { exportQuotationPdf } from '../../utils/pdf';
import type { Quotation } from '../../types';

interface Line { key: string; kind: 'unit' | 'qty'; refId: string; code: string; description: string; qty: number; price: number; discount: number }
const lineNet = (l: { qty: number; price: number; discount: number }) => l.qty * l.price - l.discount;

function QuotationForm({ edit, onClose }: { edit: Quotation | null; onClose: () => void }) {
  const ui = useUI();
  const { data } = useData(async () => { const [p, u, c, s] = await Promise.all([productsService.list(), usedTiresService.list(), customersService.list(), quotationsService.conditions()]); return { p: p.filter((x) => x.active), u: u.filter((t) => t.active && t.status !== 'Vendida'), c: c.filter((x) => x.active), s }; });
  const [f, setF] = useState({ customerId: edit?.customerId || '', isNew: !!edit && !edit.customerId, name: edit?.customerName || '', nit: edit?.customerNit || '', phone: edit?.customerPhone || '', email: edit?.customerEmail || '', saveCustomer: false, validUntil: edit?.validUntil || addDays(today(), 7), discount: edit?.discount || 0, notes: edit?.notes || '', conditions: edit?.conditions ?? '' });
  const [lines, setLines] = useState<Line[]>((edit?.items || []).map((i) => ({ key: uid(), kind: i.kind, refId: i.refId, code: i.code, description: i.description, qty: i.qty, price: i.price, discount: i.discount })));
  const [add, setAdd] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data && !edit && !f.conditions) setF((x) => ({ ...x, conditions: data.s.quotationConditions || '' })); }, [data]);
  if (!data) return <Loading />;
  const sub = lines.reduce((a, l) => a + lineNet(l), 0); const total = round2(Math.max(0, sub - f.discount));
  const addLine = () => {
    if (!add) return; const [k, id] = add.split(':');
    if (lines.some((l) => l.refId === id)) { ui.error('Ese producto ya está en la cotización'); return; }
    if (k === 'u') { const t = data.u.find((x) => x.id === id)!; setLines([...lines, { key: uid(), kind: 'unit', refId: id, code: t.code, description: `${t.brand} ${t.model} ${t.size} (usada, trilla ${t.treadMm} mm)`, qty: 1, price: t.price, discount: 0 }]); }
    else { const p = data.p.find((x) => x.id === id)!; setLines([...lines, { key: uid(), kind: 'qty', refId: id, code: p.code, description: p.name + (p.size ? ` ${p.size}` : ''), qty: 1, price: p.price, discount: 0 }]); }
    setAdd('');
  };
  const upd = (key: string, patch: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const submit = async () => {
    setBusy(true);
    try {
      const dto: any = { validUntil: f.validUntil, discount: f.discount, notes: f.notes, conditions: f.conditions, items: lines.map((l) => ({ kind: l.kind, refId: l.refId, qty: l.qty, price: l.price, discount: l.discount })),
        ...(f.isNew ? { customerName: f.name, customerNit: f.nit, customerPhone: f.phone, customerEmail: f.email, saveCustomer: f.saveCustomer } : { customerId: f.customerId }) };
      const q = edit ? await quotationsService.update(edit.id, dto) : await quotationsService.create(dto);
      ui.success(`Cotización ${q.number} ${edit ? 'actualizada' : 'registrada'}`); onClose();
    } catch (e: any) { ui.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <div className="rounded-lg border p-3">
        <div className="mb-2 flex items-center gap-4 text-sm"><label className="flex items-center gap-1.5"><input type="radio" checked={!f.isNew} onChange={() => setF({ ...f, isNew: false })} />Cliente registrado</label><label className="flex items-center gap-1.5"><input type="radio" checked={f.isNew} onChange={() => setF({ ...f, isNew: true })} />Cliente nuevo</label></div>
        {!f.isNew ? <Field label="Cliente"><select className="input" value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}><option value="">— Seleccione —</option>{data.c.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field> :
          <div className="grid gap-3 sm:grid-cols-4"><Field label="Nombre o razón social"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="NIT / documento"><input className="input" value={f.nit} onChange={(e) => setF({ ...f, nit: e.target.value })} /></Field><Field label="Teléfono"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field><Field label="Correo"><input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-4"><input type="checkbox" checked={f.saveCustomer} onChange={(e) => setF({ ...f, saveCustomer: e.target.checked })} />Guardar también como cliente registrado</label></div>}
      </div>
      <div className="grid gap-3 sm:grid-cols-3"><Field label="Fecha"><input className="input" disabled value={fdate(today())} /></Field><Field label="Válida hasta"><input type="date" className="input" min={today()} value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} /></Field><Field label="Descuento general (Bs)"><input type="number" min={0} className="input" value={f.discount} onChange={(e) => setF({ ...f, discount: Number(e.target.value) })} /></Field></div>
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2"><h4 className="mr-auto text-sm font-semibold">Detalle</h4>
          <select className="input w-80 max-w-full" value={add} onChange={(e) => setAdd(e.target.value)}><option value="">Agregar producto o llanta usada…</option>
            <optgroup label="Llantas usadas (individuales)">{data.u.map((t) => <option key={t.id} value={'u:' + t.id}>{t.code} · {t.brand} {t.model} {t.size} · {bs(t.price)}</option>)}</optgroup>
            <optgroup label="Productos">{data.p.map((p) => <option key={p.id} value={'p:' + p.id}>{p.code} · {p.name} · {bs(p.price)}</option>)}</optgroup></select>
          <button className="btn-outline" disabled={!add} onClick={addLine}><Plus className="h-4 w-4" />Agregar</button></div>
        <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-neutral-50 text-xs uppercase text-neutral-500"><tr><th className="p-2 text-left">Producto</th><th className="w-20 p-2">Cant.</th><th className="w-32 p-2">Precio</th><th className="w-24 p-2">Desc.</th><th className="p-2 text-right">Subtotal</th><th /></tr></thead>
          <tbody className="divide-y">{lines.map((l) => <tr key={l.key}><td className="p-2">{l.code} · {l.description}</td><td className="p-2"><input type="number" min={1} disabled={l.kind === 'unit'} className="input" value={l.qty} onChange={(e) => upd(l.key, { qty: Number(e.target.value) })} /></td>
            <td className="p-2"><input type="number" step="0.01" min={0} className="input" value={l.price} onChange={(e) => upd(l.key, { price: Number(e.target.value) })} /></td><td className="p-2"><input type="number" step="0.01" min={0} className="input" value={l.discount} onChange={(e) => upd(l.key, { discount: Number(e.target.value) })} /></td>
            <td className="p-2 text-right tabular-nums">{bs(lineNet(l))}</td><td className="p-2"><button className="text-red-600" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><Trash2 className="h-4 w-4" /></button></td></tr>)}
            {!lines.length && <tr><td colSpan={6} className="p-6 text-center text-neutral-400">Agregue productos o llantas usadas.</td></tr>}</tbody></table></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="space-y-3"><Field label="Observaciones"><textarea rows={2} className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field><Field label="Condiciones comerciales"><textarea rows={3} className="input" value={f.conditions} onChange={(e) => setF({ ...f, conditions: e.target.value })} /></Field></div>
        <div className="rounded-lg bg-neutral-50 p-4"><KV k="Subtotal" v={bs(sub)} /><KV k="Descuento" v={bs(f.discount)} /><div className="flex justify-between py-1.5 text-base font-bold"><span>Total</span><span className="text-brand-700">{bs(total)}</span></div><p className="mt-2 text-xs text-neutral-500">Una cotización no es una venta: no descuenta inventario ni genera cobros.</p></div></div>
      <div className="flex justify-end gap-2 border-t pt-4"><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy || !lines.length} onClick={submit}>{edit ? 'Guardar cambios' : 'Registrar cotización'}</button></div>
    </div>
  );
}

export default function Quotations() {
  const { hasPermission } = useAuth();
  const { data, loading } = useData(async () => { const [q, w] = await Promise.all([quotationsService.list(), hasPermission('warehouses.read') ? warehousesService.list() : []]); return { q, w: w.filter((x) => x.active) }; });
  const ui = useUI(); const [tab, setTab] = useState('todas'); const [form, setForm] = useState<Quotation | 'new' | null>(null); const [sel, setSel] = useState<string | null>(null);
  const [conv, setConv] = useState(false); const [cv, setCv] = useState({ warehouseId: '', payMethod: 'Efectivo', paid: 0 });
  if (loading || !data) return <Loading />;
  const cur = data.q.find((x) => x.id === sel);
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); ui.success(ok); } catch (e: any) { ui.error(e.message); } };
  const rows = data.q.filter((q) => tab === 'todas' || (tab === 'abiertas' ? ['Pendiente', 'Aprobada'].includes(q.status) : q.status === tab));
  return (
    <>
      <PageHeader title="Cotizaciones" subtitle="Ofertas comerciales para clientes. No afectan el inventario hasta convertirse en venta." actions={<PermissionButton permission="quotations.write" className="btn-primary" onClick={() => setForm('new')}><Plus className="h-4 w-4" />Nueva cotización</PermissionButton>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'todas', label: 'Historial', count: data.q.length }, { id: 'abiertas', label: 'Abiertas', count: data.q.filter((q) => ['Pendiente', 'Aprobada'].includes(q.status)).length }, { id: 'Convertida', label: 'Convertidas' }, { id: 'Anulada', label: 'Anuladas' }, { id: 'Vencida', label: 'Vencidas' }]} />
      <DataTable rows={rows} rowKey={(q) => q.id} onRowClick={(q) => setSel(q.id)} searchText={(q) => `${q.number} ${q.customerName}`} defaultSort={{ key: 'date', dir: 'desc' }}
        columns={[{ key: 'number', header: 'N°', render: (q) => <b>{q.number}</b> }, { key: 'date', header: 'Fecha', render: (q) => fdate(q.date) }, { key: 'customerName', header: 'Cliente' }, { key: 'validUntil', header: 'Válida hasta', render: (q) => fdate(q.validUntil) }, { key: 'items', header: 'Ítems', value: (q) => q.items.length, align: 'right', render: (q) => q.items.length }, { key: 'total', header: 'Total', align: 'right', render: (q) => bs(q.total) }, { key: 'status', header: 'Estado', render: (q) => <Status value={q.status === 'Aprobada' ? 'Confirmada' : q.status === 'Convertida' ? 'Convertida en venta' : q.status} /> }]} />
      <Modal open={!!form} onClose={() => setForm(null)} size="xl" title={form === 'new' ? 'Nueva cotización' : `Editar ${(form as any)?.number ?? ''}`}>{form && <QuotationForm edit={form === 'new' ? null : form} onClose={() => setForm(null)} />}</Modal>
      <Modal open={!!cur} onClose={() => setSel(null)} size="lg" title={cur ? `Cotización ${cur.number}` : ''}
        footer={cur && <><button className="btn-outline" onClick={() => exportQuotationPdf(cur)}><FileDown className="h-4 w-4" />PDF</button><button className="btn-outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button>
          {cur.status === 'Pendiente' && <><PermissionButton permission="quotations.write" className="btn-outline" onClick={() => { setForm(cur); setSel(null); }}><Pencil className="h-4 w-4" />Editar</PermissionButton><PermissionButton permission="quotations.write" className="btn-primary" onClick={() => act(() => quotationsService.approve(cur.id), 'Cotización aprobada')}><Check className="h-4 w-4" />Aprobar</PermissionButton></>}
          {cur.status === 'Aprobada' && <PermissionButton permission={['quotations.write', 'sales.write']} className="btn-primary" onClick={() => { setCv({ warehouseId: data.w[0]?.id || '', payMethod: 'Efectivo', paid: 0 }); setConv(true); }}><ShoppingCart className="h-4 w-4" />Convertir en venta</PermissionButton>}
          {['Pendiente', 'Aprobada', 'Vencida'].includes(cur.status) && cur.status !== 'Vencida' && <PermissionButton permission="quotations.write" className="btn-outline text-red-600" onClick={async () => { if (await ui.confirm(`¿Anular la cotización ${cur.number}? Se conserva en el historial.`, { danger: true, ok: 'Anular' })) act(() => quotationsService.annul(cur.id), 'Cotización anulada'); }}><XCircle className="h-4 w-4" />Anular</PermissionButton>}</>}>
        {cur && (
          <div id="print-area" className="text-sm">
            <div className="flex items-center gap-3 border-b-2 border-brand-700 pb-3"><img src={COMPANY.logo} className="h-16 w-16 object-cover" /><div><p className="text-xl font-extrabold text-brand-700">{COMPANY.name}</p><p className="text-xs">{COMPANY.slogan}</p><p className="text-xs text-neutral-500">{COMPANY.address} · {COMPANY.phone} · {COMPANY.email}</p></div>
              <div className="ml-auto text-right"><p className="font-bold">COTIZACIÓN</p><p className="text-lg font-bold text-brand-700">{cur.number}</p><Status value={cur.status === 'Aprobada' ? 'Confirmada' : cur.status === 'Convertida' ? 'Convertida en venta' : cur.status} /></div></div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2"><div><KV k="Fecha" v={fdate(cur.date)} /><KV k="Válida hasta" v={fdate(cur.validUntil)} /></div><div><KV k="Cliente" v={cur.customerName} />{cur.customerNit && <KV k="NIT / Doc." v={cur.customerNit} />}{cur.customerPhone && <KV k="Teléfono" v={cur.customerPhone} />}</div></div>
            <table className="mt-3 w-full"><thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500"><tr><th className="p-2">Código</th><th className="p-2">Descripción</th><th className="p-2 text-right">Cant.</th><th className="p-2 text-right">P. unit.</th><th className="p-2 text-right">Desc.</th><th className="p-2 text-right">Subtotal</th></tr></thead>
              <tbody className="divide-y">{cur.items.map((i) => <tr key={i.id}><td className="p-2 font-mono text-xs">{i.code}</td><td className="p-2">{i.description}</td><td className="p-2 text-right">{i.qty}</td><td className="p-2 text-right">{bs(i.price)}</td><td className="p-2 text-right">{bs(i.discount)}</td><td className="p-2 text-right">{bs(lineNet(i))}</td></tr>)}</tbody></table>
            <div className="ml-auto mt-3 w-64"><KV k="Descuento general" v={bs(cur.discount)} /><div className="flex justify-between py-1.5 text-base font-bold"><span>TOTAL</span><span className="text-brand-700">{bs(cur.total)}</span></div></div>
            {cur.notes && <p className="mt-3"><b>Observaciones:</b> {cur.notes}</p>}<p className="mt-3 text-xs text-neutral-500"><b>Condiciones comerciales:</b> {cur.conditions}</p>
            {cur.saleId && <p className="mt-2 text-xs text-emerald-700">Convertida en venta (referencia guardada).</p>}
          </div>)}
      </Modal>
      <Modal open={conv} onClose={() => setConv(false)} size="sm" title="Convertir en venta" footer={<><button className="btn-outline" onClick={() => setConv(false)}>Cancelar</button><PermissionButton permission={['quotations.write', 'sales.write']} className="btn-primary" onClick={() => act(async () => { await quotationsService.convert(cur!.id, cv); setConv(false); }, 'Venta generada desde la cotización; inventario actualizado')}>Crear venta</PermissionButton></>}>
        <div className="space-y-3"><p className="text-sm text-neutral-600">Se crea la venta con los precios de la cotización, se valida el stock y se descuenta del depósito elegido. Solo puede hacerse una vez.</p>
          <Field label="Depósito de salida"><select className="input" value={cv.warehouseId} onChange={(e) => setCv({ ...cv, warehouseId: e.target.value })}>{data.w.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Forma de pago"><select className="input" value={cv.payMethod} onChange={(e) => setCv({ ...cv, payMethod: e.target.value })}>{['Efectivo', 'Transferencia', 'QR', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></Field>
          <Field label="Pago recibido ahora (Bs)"><input type="number" min={0} className="input" value={cv.paid} onChange={(e) => setCv({ ...cv, paid: Number(e.target.value) })} /></Field></div>
      </Modal>
    </>
  );
}
