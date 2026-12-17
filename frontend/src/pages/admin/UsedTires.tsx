import { useState } from 'react';
import { z } from 'zod';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../hooks/useData';
import { usedTiresService } from '../../services/products.service';
import { suppliersService } from '../../services/suppliers.service';
import { warehousesService } from '../../services/warehouses.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { EntityForm } from '../../components/forms/EntityForm';
import { KV, Loading, PageHeader, Status } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { bs, fdate, today } from '../../utils/format';
import type { TireStatus, UsedTire } from '../../types';

const STATUS: TireStatus[] = ['Disponible', 'Reservada', 'Vendida', 'En revisión', 'Dañada', 'Retirada del inventario'];
const MANUAL: TireStatus[] = ['Disponible', 'En revisión', 'Dañada', 'Retirada del inventario'];
const num = (m: string) => z.number({ invalid_type_error: 'Ingrese un número' }).min(0, m);
const schema = z.object({
  brand: z.string().min(1, 'Ingrese la marca'), model: z.string().min(1, 'Ingrese el modelo'), size: z.string().min(1, 'Ingrese la medida'), construction: z.string().default('Radial'), application: z.string(),
  treadMm: num('No puede ser negativa').max(30, 'Valor poco realista'), overall: z.string(), treadCondition: z.string().default(''), sidewallLeft: z.string(), sidewallRight: z.string(), beads: z.string().default(''),
  cuts: z.string().default(''), cracks: z.string().default(''), irregularWear: z.string().default(''), deformations: z.string().default(''), repairs: z.string().default(''), notes: z.string().default(''),
  purchasePrice: num('No puede ser negativo'), price: num('No puede ser negativo'), supplierId: z.string().optional(), origin: z.string().default(''), acquiredAt: z.string().min(1, 'Seleccione la fecha'), locationId: z.string().min(1, 'Seleccione la ubicación'),
  status: z.string(), published: z.boolean(), photos: z.array(z.string()).default([]),
}).refine((v) => v.price >= v.purchasePrice, { path: ['price'], message: 'El precio sugerido es menor al costo de compra' });

export default function UsedTires() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('used_tires.write');
  const canReadSuppliers = hasPermission('suppliers.read');
  const { data, loading } = useData(() => usedTiresService.list());
  const { data: sups } = useData(async () => (canReadSuppliers ? suppliersService.list() : []), [canReadSuppliers]);
  const { data: locs } = useData(async () => (hasPermission('warehouses.read') ? warehousesService.locations() : []), []);
  const ui = useUI(); const [sel, setSel] = useState<string | null>(null); const [edit, setEdit] = useState<UsedTire | 'new' | null>(null);
  const [st, setSt] = useState('Todos'); const [photo, setPhoto] = useState(0);
  if (loading || !data) return <Loading />;
  const t = data.find((x) => x.id === sel);
  const rows = data.filter((r) => r.active && (st === 'Todos' || r.status === st));
  const supName = (id?: string) => sups?.find((s) => s.id === id)?.name || '—';
  const level = (v: string) => <Status value={v === 'Bueno' || v === 'Ninguno' || v === 'Ninguna' || v === 'Buen estado' ? 'Disponible' : v === 'Malo' || /profund|visible|notorio|abult/i.test(v) ? 'Dañada' : 'Pendiente'} />;
  const fields = [
    { name: 'brand', label: 'Marca' }, { name: 'model', label: 'Modelo' }, { name: 'size', label: 'Medida' }, { name: 'construction', label: 'Tipo de construcción' },
    { name: 'application', label: 'Aplicación', type: 'select' as const, options: ['Tracción', 'Direccional', 'Mixta'] }, { name: 'treadMm', label: 'Profundidad de trilla (mm)', type: 'number' as const },
    { name: 'overall', label: 'Estado general', type: 'select' as const, options: ['Excelente', 'Bueno', 'Regular', 'Malo'] }, { name: 'treadCondition', label: 'Banda de rodamiento' },
    { name: 'sidewallLeft', label: 'Lateral izquierdo', type: 'select' as const, options: ['Bueno', 'Regular', 'Malo'] }, { name: 'sidewallRight', label: 'Lateral derecho', type: 'select' as const, options: ['Bueno', 'Regular', 'Malo'] },
    { name: 'beads', label: 'Estado de los talones' }, { name: 'cuts', label: 'Cortes' }, { name: 'cracks', label: 'Grietas' }, { name: 'irregularWear', label: 'Desgaste irregular' }, { name: 'deformations', label: 'Deformaciones' }, { name: 'repairs', label: 'Reparaciones' },
    { name: 'purchasePrice', label: 'Precio de compra (Bs)', type: 'number' as const }, { name: 'price', label: 'Precio de venta sugerido (Bs)', type: 'number' as const },
    ...(canReadSuppliers ? [{ name: 'supplierId', label: 'Proveedor', type: 'select' as const, options: [{ value: '', label: '— Ninguno —' }, ...(sups || []).map((s) => ({ value: s.id, label: s.name }))] }] : []), { name: 'origin', label: 'Procedencia' },
    { name: 'acquiredAt', label: 'Fecha de adquisición', type: 'date' as const }, { name: 'locationId', label: 'Depósito y ubicación', type: 'select' as const, options: [{ value: '', label: '— Seleccione —' }, ...(locs || []).filter((l) => l.active).map((l) => ({ value: l.id, label: l.path }))] },
    { name: 'status', label: 'Estado comercial', type: 'select' as const, options: edit !== 'new' && edit && ['Vendida', 'Reservada'].includes(edit.status) ? [edit.status] : MANUAL, disabled: edit !== 'new' && !!edit && ['Vendida', 'Reservada'].includes(edit.status) },
    { name: 'published', label: 'Catálogo público', type: 'checkbox' as const, hint: 'Publicar' }, { name: 'notes', label: 'Observaciones', type: 'textarea' as const, span: 3 as const }, { name: 'photos', label: 'Fotografías', type: 'photos' as const, span: 3 as const },
  ];
  const save = async (v: any) => { const wid = locs?.find((l) => l.id === v.locationId)?.warehouseId; const payload = { ...v, warehouseId: wid }; if (edit === 'new') await usedTiresService.create(payload); else if (edit) await usedTiresService.update(edit.id, payload); ui.success(edit === 'new' ? 'Llanta registrada con código único' : 'Cambios guardados'); setEdit(null); };
  const changeStatus = async (s: TireStatus) => { try { await usedTiresService.setStatus(t!.id, s); ui.success(`Estado actualizado: ${s}`); } catch (e: any) { ui.error(e.message); } };
  return (
    <>
      <PageHeader title="Llantas usadas" subtitle="Cada llanta es una unidad física con código único irrepetible" actions={canWrite && <button className="btn-primary" onClick={() => setEdit('new')}><Plus className="h-4 w-4" />Registrar llanta</button>} />
      <DataTable rows={rows} rowKey={(r) => r.id} onRowClick={(r) => { setSel(r.id); setPhoto(0); }} searchText={(r) => `${r.code} ${r.brand} ${r.model} ${r.size} ${r.status}`} defaultSort={{ key: 'code', dir: 'asc' }}
        toolbar={<select className="input w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option>Todos</option>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>}
        columns={[
          { key: 'code', header: 'Código', render: (r) => <span className="font-mono text-xs font-semibold text-brand-800">{r.code}</span> }, { key: 'brand', header: 'Marca' }, { key: 'model', header: 'Modelo' }, { key: 'size', header: 'Medida' },
          { key: 'treadMm', header: 'Trilla (mm)', align: 'right' }, { key: 'overall', header: 'Estado general' }, { key: 'purchasePrice', header: 'Compra', align: 'right', render: (r) => bs(r.purchasePrice) },
          { key: 'price', header: 'Precio sug.', align: 'right', render: (r) => bs(r.price) }, { key: 'status', header: 'Estado comercial', render: (r) => <Status value={r.status} /> }, { key: 'location', header: 'Ubicación', render: (r) => `${r.warehouse ? r.warehouse + ' · ' : ''}${r.location}` },
          { key: '_a', header: '', sortable: false, render: (r) => <button className="btn-outline btn-sm" onClick={(e) => { e.stopPropagation(); setSel(r.id); setPhoto(0); }}><Eye className="h-3.5 w-3.5" />Ficha</button> },
        ]} />
      <Modal open={!!t} onClose={() => setSel(null)} size="xl" title={t ? <span>Ficha de llanta · <span className="font-mono text-brand-800">{t.code}</span></span> : ''}
        footer={t && canWrite && <><div className="mr-auto flex items-center gap-2 text-sm"><span className="text-neutral-500">Cambiar estado:</span><select className="input w-auto" value={['Vendida', 'Reservada'].includes(t.status) ? '' : t.status} disabled={['Vendida', 'Reservada'].includes(t.status)} onChange={(e) => changeStatus(e.target.value as TireStatus)}>{['Vendida', 'Reservada'].includes(t.status) && <option value="">{t.status}</option>}{MANUAL.map((s) => <option key={s}>{s}</option>)}</select></div><button className="btn-outline" onClick={() => { setEdit(t); setSel(null); }}><Pencil className="h-4 w-4" />Editar</button></>}>
        {t && (
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <div><img src={t.photos[photo] || t.photos[0]} className="aspect-[4/3] w-full rounded-lg border object-cover" /><div className="mt-2 flex gap-2">{t.photos.map((p, i) => <img key={i} src={p} onClick={() => setPhoto(i)} className={`h-14 w-[72px] cursor-pointer rounded border-2 object-cover ${i === photo ? 'border-brand-700' : 'border-transparent'}`} />)}</div>
              <div className="mt-3 rounded-lg bg-neutral-50 p-3"><p className="text-xs uppercase text-neutral-500">Precio sugerido</p><p className="text-2xl font-bold text-brand-700">{bs(t.price)}</p><div className="mt-1"><Status value={t.status} /></div></div></div>
            <div className="grid gap-x-8 sm:grid-cols-2">
              <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Identificación</h4><KV k="Código de inventario" v={t.code} /><KV k="Marca" v={t.brand} /><KV k="Modelo" v={t.model} /><KV k="Medida" v={t.size} /><KV k="Construcción" v={t.construction} /><KV k="Aplicación" v={t.application} /><KV k="Depósito" v={t.warehouse || '—'} /><KV k="Ubicación" v={t.location} />
                <h4 className="mb-1 mt-4 text-xs font-bold uppercase text-brand-800">Adquisición</h4><KV k="Precio de compra" v={bs(t.purchasePrice)} /><KV k="Proveedor" v={supName(t.supplierId)} /><KV k="Procedencia" v={t.origin || '—'} /><KV k="Fecha" v={fdate(t.acquiredAt)} /></div>
              <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Condición</h4><KV k="Profundidad de trilla" v={`${t.treadMm} mm`} /><KV k="Estado general" v={t.overall} /><KV k="Banda de rodamiento" v={t.treadCondition} />
                <KV k="Lateral izquierdo" v={<>{t.sidewallLeft} {level(t.sidewallLeft)}</>} /><KV k="Lateral derecho" v={<>{t.sidewallRight} {level(t.sidewallRight)}</>} /><KV k="Talones" v={t.beads} /><KV k="Cortes" v={<>{t.cuts} {level(t.cuts)}</>} /><KV k="Grietas" v={<>{t.cracks} {level(t.cracks)}</>} />
                <KV k="Desgaste irregular" v={t.irregularWear} /><KV k="Deformaciones" v={t.deformations} /><KV k="Reparaciones" v={t.repairs} /></div>
              <div className="sm:col-span-2"><h4 className="mb-1 mt-4 text-xs font-bold uppercase text-brand-800">Observaciones</h4><p className="rounded bg-neutral-50 p-3 text-sm">{t.notes || 'Sin observaciones.'}</p></div>
            </div>
          </div>)}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} size="xl" title={edit === 'new' ? 'Registrar llanta usada' : `Editar ${edit ? (edit as any).code : ''}`}>
        {edit && <EntityForm fields={fields} schema={schema} cols={3}
          defaults={edit === 'new' ? { brand: '', model: '', size: '', construction: 'Radial', application: 'Mixta', treadMm: 10, overall: 'Bueno', treadCondition: 'Desgaste parejo', sidewallLeft: 'Bueno', sidewallRight: 'Bueno', beads: 'Buen estado', cuts: 'Ninguno', cracks: 'Ninguna', irregularWear: 'Ninguno', deformations: 'Ninguna', repairs: 'Sin reparaciones', notes: '', purchasePrice: 0, price: 0, supplierId: '', origin: '', acquiredAt: today(), locationId: locs?.find((l) => l.sector === 'B')?.id || locs?.[0]?.id || '', status: 'Disponible', published: true, photos: [] } : edit}
          onSubmit={save} onCancel={() => setEdit(null)} />}
      </Modal>
    </>
  );
}
