import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';
import { Check, Plus, ShoppingCart, X } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { reservationsService } from '../../services/reservations.service';
import { productsService, usedTiresService } from '../../services/products.service';
import { warehousesService } from '../../services/warehouses.service';
import { customersService } from '../../services/customers.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { Field, Loading, PageHeader, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { addDays, bs, fdate, today } from '../../utils/format';
import type { Reservation } from '../../types';

export default function Reservations() {
  const {hasPermission} = useAuth();
  const { data, loading } = useData(async () => { const [r, c, p, u, w] = await Promise.all([reservationsService.list(), hasPermission('customers.read') ? customersService.list() : [], hasPermission('products.read') ? productsService.list() : [], hasPermission('used_tires.read') ? usedTiresService.list() : [], hasPermission('warehouses.read') ? warehousesService.list() : []]); return { r, c: c.filter((x) => x.active), p: p.filter((x) => x.active && x.stock > 0), u: u.filter((t) => t.active && t.status === 'Disponible'), w: w.filter((x) => x.active) }; });
  const ui = useUI(); const [open, setOpen] = useState(false); const [tab, setTab] = useState('todas');
  const [f, setF] = useState({ customerId: '', pick: '', qty: 1, due: addDays(today(), 7), deposit: 0, notes: '', warehouseId: '', method: 'Efectivo' });
  if (loading || !data) return <Loading />;
  const cn = (id: string) => data.c.find((c) => c.id === id)?.name || '—';
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); ui.success(ok); } catch (e: any) { ui.error(e.message); } };
  const save = async () => { const [k, id] = f.pick.split(':'); await act(async () => { await reservationsService.create({ customerId: f.customerId, kind: k === 'u' ? 'unit' : 'qty', refId: id, qty: f.qty, warehouseId: f.warehouseId || undefined, due: f.due, deposit: f.deposit, notes: f.notes, method: f.method }); setOpen(false); setF({ ...f, pick: '', deposit: 0, notes: '' }); }, 'Reserva registrada: las unidades dejan de estar disponibles'); };
  const active = (r: Reservation) => r.status === 'Pendiente' || r.status === 'Confirmada';
  const rows = data.r.filter((r) => tab === 'todas' || (tab === 'activas' ? active(r) : !active(r)));
  return (
    <>
      <PageHeader title="Reservas" subtitle="Las unidades reservadas no están disponibles para otras ventas" actions={<PermissionButton permission="reservations.write" className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Nueva reserva</PermissionButton>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'todas', label: 'Todas', count: data.r.length }, { id: 'activas', label: 'Activas', count: data.r.filter(active).length }, { id: 'cerradas', label: 'Cerradas' }]} />
      <DataTable rows={rows} rowKey={(r) => r.id} searchText={(r) => `${r.number} ${cn(r.customerId)} ${r.description}`} defaultSort={{ key: 'date', dir: 'desc' }}
        columns={[{ key: 'number', header: 'N°', render: (r) => <b>{r.number}</b> }, { key: 'cust', header: 'Cliente', value: (r) => cn(r.customerId), render: (r) => cn(r.customerId) }, { key: 'description', header: 'Producto / unidad' }, { key: 'qty', header: 'Cant.', align: 'right' }, { key: 'date', header: 'Fecha', render: (r) => fdate(r.date) }, { key: 'due', header: 'Vence', render: (r) => fdate(r.due) },
          { key: 'deposit', header: 'Anticipo', align: 'right', render: (r) => bs(r.deposit) }, { key: 'status', header: 'Estado', render: (r) => <Status value={r.status} /> },
          { key: '_a', header: '', sortable: false, render: (r) => active(r) ? <div className="flex gap-1">{r.status === 'Pendiente' && <PermissionButton permission="reservations.write" className="btn-outline btn-sm" title="Confirmar" onClick={() => act(() => reservationsService.confirm(r.id), 'Reserva confirmada')}><Check className="h-3.5 w-3.5" /></PermissionButton>}
            <PermissionButton permission={['reservations.write', 'sales.write']} className="btn-outline btn-sm" title="Convertir en venta" onClick={async () => { if (await ui.confirm(`¿Convertir la reserva ${r.number} en venta? El anticipo se aplica como pago.`)) act(() => reservationsService.convert(r.id), 'Reserva convertida en venta'); }}><ShoppingCart className="h-3.5 w-3.5" /></PermissionButton>
            <PermissionButton permission="reservations.write" className="btn-outline btn-sm text-red-600" title="Cancelar" onClick={async () => { if (await ui.confirm(`¿Cancelar la reserva ${r.number}? Se libera el producto y se devuelve el anticipo.`, { danger: true, ok: 'Cancelar reserva' })) act(() => reservationsService.cancel(r.id), 'Reserva cancelada'); }}><X className="h-3.5 w-3.5" /></PermissionButton></div> : null }]} />
      <Modal open={open} onClose={() => setOpen(false)} title="Nueva reserva" footer={<><button className="btn-outline" onClick={() => setOpen(false)}>Cancelar</button><PermissionButton permission="reservations.write" className="btn-primary" disabled={!f.customerId || !f.pick} onClick={save}>Registrar reserva</PermissionButton></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cliente" span={2}><select className="input" value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}><option value="">— Seleccione —</option>{data.c.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Producto o llanta usada (unidad individual)" span={2}><select className="input" value={f.pick} onChange={(e) => setF({ ...f, pick: e.target.value })}><option value="">— Seleccione —</option><optgroup label="Llantas usadas">{data.u.map((t) => <option key={t.id} value={'u:' + t.id}>{t.code} · {t.brand} {t.model} {t.size}</option>)}</optgroup><optgroup label="Productos">{data.p.map((p) => <option key={p.id} value={'p:' + p.id}>{p.code} · {p.name} (stock {p.stock})</option>)}</optgroup></select></Field>
          <Field label="Depósito (productos por cantidad)"><select className="input" disabled={f.pick.startsWith('u:')} value={f.warehouseId} onChange={(e) => setF({ ...f, warehouseId: e.target.value })}><option value="">— Principal —</option>{data.w.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Cantidad"><input type="number" min={1} className="input" disabled={f.pick.startsWith('u:')} value={f.pick.startsWith('u:') ? 1 : f.qty} onChange={(e) => setF({ ...f, qty: Number(e.target.value) })} /></Field>
          <Field label="Vencimiento"><input type="date" className="input" min={today()} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
          <Field label="Anticipo (Bs)"><input type="number" min={0} className="input" value={f.deposit} onChange={(e) => setF({ ...f, deposit: Number(e.target.value) })} /></Field>
          <Field label="Forma de pago del anticipo"><select className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['Efectivo', 'Transferencia', 'QR'].map((m) => <option key={m}>{m}</option>)}</select></Field>
          <Field label="Observaciones"><input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
