import { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowRightLeft, ArrowUpFromLine } from 'lucide-react';
import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../hooks/useData';
import { inventoryService } from '../../services/inventory.service';
import { warehousesService } from '../../services/warehouses.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { Field, Loading, PageHeader, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { fdt } from '../../utils/format';
import type { StockRow } from '../../types';

export default function Inventory() {
  const { hasPermission } = useAuth();
  const [wh, setWh] = useState(''); const [sector, setSector] = useState(''); const [cat, setCat] = useState('Todas'); const [tab, setTab] = useState('stock');
  const { data, loading } = useData(async () => { const [rows, all, m, t, w, l] = await Promise.all([inventoryService.stock({ warehouseId: wh || undefined, sectorId: sector || undefined }), inventoryService.stock(), inventoryService.movements(), inventoryService.transfers(), hasPermission('warehouses.read') ? warehousesService.list() : [], hasPermission('warehouses.read') ? warehousesService.locations() : []]); return { rows, all, m, t, w, l }; }, [wh, sector]);
  const ui = useUI();
  const [mv, setMv] = useState<{ row: StockRow; type: 'Entrada' | 'Salida' } | null>(null); const [qty, setQty] = useState(1); const [reason, setReason] = useState(''); const [mwh, setMwh] = useState(''); const [mloc, setMloc] = useState('');
  const [tr, setTr] = useState(false); const [tf, setTf] = useState({ from: '', to: '', toLoc: '', item: '', qty: 1, notes: '' });
  const grouped = useMemo(() => {
    const map = new Map<string, any>();
    (data?.all || []).forEach((r) => { const k = r.kind + (r.productId || r.usedTireId); const g = map.get(k) || { ...r, available: 0, reserved: 0, total: 0, locs: new Set<string>() }; g.available += r.available; g.reserved += r.reserved; g.total += r.total; if (r.location !== '—') g.locs.add(`${r.warehouse}: ${r.location}`); map.set(k, g); });
    return [...map.values()].map((g) => ({ ...g, locsText: [...g.locs].join(' · ') || '—' }));
  }, [data]);
  if (loading || !data) return <Loading />;
  const rows = data.rows.filter((r) => cat === 'Todas' || r.category === cat);
  const sectors = data.w.find((w) => w.id === wh)?.sectors || [];
  const whLocs = (id: string) => data.l.filter((l) => l.warehouseId === id && l.active);
  const openMv = (row: StockRow, type: 'Entrada' | 'Salida') => { setMv({ row, type }); setQty(1); setReason(''); setMwh(row.warehouseId || data.w[0]?.id || ''); setMloc(row.locationId || ''); };
  const doMove = async () => { try { await inventoryService.adjust(mv!.row.productId!, mwh, mv!.type, qty, reason, mloc || undefined); ui.success(`${mv!.type} registrada`); setMv(null); } catch (e: any) { ui.error(e.message); } };
  const fromRows = data.all.filter((r) => r.warehouseId === tf.from && r.available > 0 && (r.kind === 'unit' ? ['Disponible'].includes(r.state) : true));
  const sel = fromRows.find((r) => r.key === tf.item);
  const doTransfer = async () => { try { await inventoryService.transfer({ fromWarehouseId: tf.from, toWarehouseId: tf.to, toLocationId: tf.toLoc || undefined, fromLocationId: sel?.kind === 'product' ? sel.locationId : undefined, productId: sel?.kind === 'product' ? sel.productId : undefined, usedTireId: sel?.kind === 'unit' ? sel.usedTireId : undefined, qty: sel?.kind === 'product' ? tf.qty : undefined, notes: tf.notes }); ui.success('Transferencia registrada'); setTr(false); } catch (e: any) { ui.error(e.message); } };
  const stateCol = { key: 'state', header: 'Estado', render: (r: any) => <Status value={r.state} /> };
  return (
    <>
      <PageHeader title="Inventario" subtitle="Existencias por depósito, sector y ubicación; movimientos y transferencias" actions={<PermissionButton permission="inventory.transfer" className="btn-primary" onClick={() => { setTf({ from: data.w[0]?.id || '', to: '', toLoc: '', item: '', qty: 1, notes: '' }); setTr(true); }}><ArrowRightLeft className="h-4 w-4" />Transferir entre depósitos</PermissionButton>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'stock', label: 'Por ubicación', count: rows.length }, { id: 'producto', label: 'Por producto (total)', count: grouped.length }, { id: 'mov', label: 'Movimientos', count: data.m.length }, { id: 'trf', label: 'Transferencias', count: data.t.length }]} />
      {tab === 'stock' && (
        <DataTable rows={rows} rowKey={(r) => r.key} searchText={(r) => `${r.code} ${r.name} ${r.brand} ${r.size} ${r.location} ${r.warehouse}`} defaultSort={{ key: 'code', dir: 'asc' }}
          toolbar={<><select className="input w-auto" value={wh} onChange={(e) => { setWh(e.target.value); setSector(''); }}><option value="">Todos los depósitos</option>{data.w.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            <select className="input w-auto" value={sector} disabled={!wh} onChange={(e) => setSector(e.target.value)}><option value="">Todos los sectores</option>{sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>{['Todas', 'Llanta nueva', 'Llanta usada', 'Aro', 'Cámara', 'Ponchillo', 'Accesorio'].map((c) => <option key={c}>{c}</option>)}</select></>}
          columns={[{ key: 'code', header: 'Código' }, { key: 'name', header: 'Producto' }, { key: 'category', header: 'Categoría' }, { key: 'size', header: 'Medida' }, { key: 'warehouse', header: 'Depósito' }, { key: 'sector', header: 'Sector' }, { key: 'location', header: 'Ubicación' },
            { key: 'available', header: 'Disponible', align: 'right' }, { key: 'reserved', header: 'Reservado', align: 'right' }, { key: 'total', header: 'Total', align: 'right' }, stateCol,
            { key: '_a', header: '', sortable: false, render: (r) => r.kind === 'product' && r.warehouseId ? <div className="flex gap-1"><PermissionButton permission="inventory.adjust" className="btn-outline btn-sm" title="Entrada" onClick={() => openMv(r, 'Entrada')}><ArrowDownToLine className="h-3.5 w-3.5" /></PermissionButton><PermissionButton permission="inventory.adjust" className="btn-outline btn-sm" title="Salida" onClick={() => openMv(r, 'Salida')}><ArrowUpFromLine className="h-3.5 w-3.5" /></PermissionButton></div> : null }]} />)}
      {tab === 'producto' && (
        <DataTable rows={grouped} rowKey={(r) => r.key} searchText={(r) => `${r.code} ${r.name} ${r.brand} ${r.size}`} defaultSort={{ key: 'code', dir: 'asc' }}
          columns={[{ key: 'code', header: 'Código' }, { key: 'name', header: 'Producto' }, { key: 'category', header: 'Categoría' }, { key: 'size', header: 'Medida' }, { key: 'available', header: 'Disponible', align: 'right' }, { key: 'reserved', header: 'Reservado', align: 'right' }, { key: 'total', header: 'Total', align: 'right' }, { key: 'locsText', header: 'Ubicaciones' }, stateCol]} />)}
      {tab === 'mov' && (
        <DataTable rows={data.m} rowKey={(r) => r.id} pageSize={15} searchText={(r) => `${r.itemCode} ${r.itemName} ${r.reason} ${r.doc}`} defaultSort={{ key: 'date', dir: 'desc' }}
          columns={[{ key: 'date', header: 'Fecha', render: (r) => fdt(r.date) }, { key: 'type', header: 'Tipo', render: (r) => <Status value={r.type} /> }, { key: 'itemCode', header: 'Código' }, { key: 'itemName', header: 'Producto' }, { key: 'qty', header: 'Cant.', align: 'right' }, { key: 'reason', header: 'Motivo' }, { key: 'doc', header: 'Documento' }]} />)}
      {tab === 'trf' && (
        <DataTable rows={data.t} rowKey={(r) => r.id} searchText={(r) => `${r.number} ${r.itemCode} ${r.itemName} ${r.fromWarehouse} ${r.toWarehouse}`} defaultSort={{ key: 'date', dir: 'desc' }}
          columns={[{ key: 'number', header: 'N°' }, { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) }, { key: 'itemName', header: 'Producto', render: (r) => `${r.itemCode} · ${r.itemName}` }, { key: 'qty', header: 'Cant.', align: 'right' }, { key: 'from', header: 'Origen', value: (r) => r.fromWarehouse, render: (r) => r.fromWarehouse }, { key: 'to', header: 'Destino', value: (r) => r.toWarehouse, render: (r) => `${r.toWarehouse} (${r.toLocation})` }, { key: 'notes', header: 'Observaciones' }]} />)}
      <Modal open={!!mv} onClose={() => setMv(null)} size="sm" title={`${mv?.type} de inventario`} footer={<><button className="btn-outline" onClick={() => setMv(null)}>Cancelar</button><button className="btn-primary" onClick={doMove}>Registrar</button></>}>
        {mv && <div className="space-y-3"><p className="text-sm"><b>{mv.row.name}</b> — en {mv.row.location}: {mv.row.available} disponibles</p>
          <Field label="Depósito"><select className="input" value={mwh} onChange={(e) => { setMwh(e.target.value); setMloc(''); }}>{data.w.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Ubicación" hint={mv.type === 'Salida' ? 'Vacío = de cualquier ubicación del depósito' : 'Vacío = ubicación por defecto del depósito'}><select className="input" value={mloc} onChange={(e) => setMloc(e.target.value)}><option value="">— Automática —</option>{whLocs(mwh).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></Field>
          <Field label="Cantidad"><input type="number" min={1} className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
          <Field label="Motivo"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej: conteo físico, merma…" /></Field></div>}
      </Modal>
      <Modal open={tr} onClose={() => setTr(false)} title="Transferir entre depósitos" footer={<><button className="btn-outline" onClick={() => setTr(false)}>Cancelar</button><button className="btn-primary" disabled={!tf.from || !tf.to || !sel} onClick={doTransfer}>Transferir</button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Depósito de origen"><select className="input" value={tf.from} onChange={(e) => setTf({ ...tf, from: e.target.value, item: '' })}>{data.w.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Depósito de destino"><select className="input" value={tf.to} onChange={(e) => setTf({ ...tf, to: e.target.value, toLoc: '' })}><option value="">— Seleccione —</option>{data.w.filter((w) => w.active && w.id !== tf.from).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Producto o llanta usada (unidad física)" span={2}><select className="input" value={tf.item} onChange={(e) => setTf({ ...tf, item: e.target.value, qty: 1 })}><option value="">— Seleccione —</option>{fromRows.map((r) => <option key={r.key} value={r.key}>{r.code} · {r.name} {r.size} · {r.location} {r.kind === 'product' ? `(disp. ${r.available})` : '(unidad)'}</option>)}</select></Field>
          {sel?.kind === 'product' && <Field label="Cantidad"><input type="number" min={1} max={sel.available} className="input" value={tf.qty} onChange={(e) => setTf({ ...tf, qty: Number(e.target.value) })} /></Field>}
          <Field label="Ubicación de destino" hint="Vacío = ubicación por defecto"><select className="input" value={tf.toLoc} onChange={(e) => setTf({ ...tf, toLoc: e.target.value })}><option value="">— Automática —</option>{whLocs(tf.to).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></Field>
          <Field label="Observaciones" span={2}><input className="input" value={tf.notes} onChange={(e) => setTf({ ...tf, notes: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
