import { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../hooks/useData';
import { warehousesService } from '../../services/warehouses.service';
import { inventoryService } from '../../services/inventory.service';
import { Loading, PageHeader, Status } from '../../components/common/ui';
import { Modal } from '../../components/modals/Modal';
import { EntityForm } from '../../components/forms/EntityForm';
import { useUI } from '../../context/UIContext';
import type { Warehouse } from '../../types';

const whSchema = z.object({ code: z.string().optional(), name: z.string().min(3, 'Ingrese el nombre'), address: z.string().default(''), description: z.string().default(''), notes: z.string().default(''), active: z.boolean() });
export default function Warehouses() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('warehouses.write');
  const canInv = hasPermission('inventory.read');
  const { data, loading } = useData(async () => { const [w, s] = await Promise.all([warehousesService.list(), canInv ? inventoryService.summary() : []]); return { w, s }; }, [canInv]);
  const ui = useUI(); const [edit, setEdit] = useState<Warehouse | 'new' | null>(null);
  const [sec, setSec] = useState<Record<string, { code: string; name: string }>>({}); const [loc, setLoc] = useState<Record<string, { code: string; row: string; position: string }>>({});
  const setL = (id: string, patch: Partial<{ code: string; row: string; position: string }>) => setLoc((l) => ({ ...l, [id]: { ...(l[id] || { code: '', row: '', position: '' }), ...patch } }));
  const setS = (id: string, patch: Partial<{ code: string; name: string }>) => setSec((l) => ({ ...l, [id]: { ...(l[id] || { code: '', name: '' }), ...patch } }));
  if (loading || !data) return <Loading />;
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); ui.success(ok); } catch (e: any) { ui.error(e.message); } };
  return (
    <>
      <PageHeader title="Depósitos, sectores y ubicaciones" subtitle="Cada depósito se divide en sectores y ubicaciones físicas (fila / posición). Las existencias se controlan por ubicación." actions={canWrite && <button className="btn-primary" onClick={() => setEdit('new')}><Plus className="h-4 w-4" />Nuevo depósito</button>} />
      <div className="space-y-4">
        {data.w.map((w) => {
          const sm = data.s.find((x) => x.warehouseId === w.id);
          return (
            <div key={w.id} className="card p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div><h3 className="font-semibold">{w.name} <span className="ml-1 rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs text-neutral-600">{w.code}</span></h3><p className="text-sm text-neutral-500">{w.address}{w.description ? ` · ${w.description}` : ''}</p>
                  <p className="mt-1 text-xs text-neutral-500">{sm ? `${sm.units} unidades en ${sm.products} productos · ${sm.usedTires} llantas usadas · ${sm.reserved} reservadas` : 'Sin existencias'}</p></div>
                <div className="flex items-center gap-2"><Status value={w.active ? 'Activo' : 'Inactivo'} />{canWrite && <><button className="btn-outline btn-sm" onClick={() => setEdit(w)}><Pencil className="h-3.5 w-3.5" /></button>
                  <button className="btn-outline btn-sm" onClick={() => run(() => (w.active ? warehousesService.remove(w.id) : warehousesService.restore(w.id)), w.active ? 'Depósito desactivado' : 'Depósito activado')}><Power className="h-3.5 w-3.5" />{w.active ? 'Desactivar' : 'Activar'}</button></>}</div></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {w.sectors.map((s) => (
                  <div key={s.id} className={`rounded-lg border p-3 ${s.active ? '' : 'opacity-50'}`}>
                    <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">{s.name}</p>{canWrite && <button className="text-xs text-neutral-500 underline" onClick={() => run(() => warehousesService.updateSector(s.id, { active: !s.active }), 'Sector actualizado')}>{s.active ? 'Desactivar' : 'Activar'}</button>}</div>
                    <div className="flex flex-wrap gap-1.5">{s.locations.map((l) => (
                      <button key={l.id} disabled={!canWrite} title={`${canWrite ? (l.active ? 'Desactivar' : 'Activar') + ' · ' : ''}fila ${l.row || '-'}, posición ${l.position || '-'}`} onClick={() => canWrite && run(() => warehousesService.updateLocation(l.id, { active: !l.active }), 'Ubicación actualizada')}
                        className={`flex items-center gap-1 rounded border px-2 py-1 text-xs ${l.active ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-neutral-200 bg-neutral-100 text-neutral-400 line-through'}`}>{canWrite && <Power className="h-3 w-3" />}{l.label}{l.row ? ` (F${l.row}${l.position ? '·P' + l.position : ''})` : ''}</button>))}</div>
                    {canWrite && <div className="mt-2 flex gap-1"><input className="input !py-1 text-xs" placeholder="Código" value={loc[s.id]?.code || ''} onChange={(e) => setL(s.id, { code: e.target.value })} />
                      <input className="input !py-1 w-14 text-xs" placeholder="Fila" value={loc[s.id]?.row || ''} onChange={(e) => setL(s.id, { row: e.target.value })} />
                      <input className="input !py-1 w-14 text-xs" placeholder="Pos." value={loc[s.id]?.position || ''} onChange={(e) => setL(s.id, { position: e.target.value })} />
                      <button className="btn-outline btn-sm" disabled={!loc[s.id]?.code} onClick={() => run(async () => { await warehousesService.addLocation(s.id, loc[s.id]); setLoc({ ...loc, [s.id]: { code: '', row: '', position: '' } }); }, 'Ubicación agregada')}><Plus className="h-3 w-3" /></button></div>}
                  </div>))}
                {canWrite && <div className="rounded-lg border border-dashed p-3"><p className="mb-2 text-sm font-semibold">Nuevo sector</p><div className="space-y-1"><input className="input !py-1 text-xs" placeholder="Código (ej. E)" value={sec[w.id]?.code || ''} onChange={(e) => setS(w.id, { code: e.target.value })} />
                  <input className="input !py-1 text-xs" placeholder="Nombre (opcional)" value={sec[w.id]?.name || ''} onChange={(e) => setS(w.id, { name: e.target.value })} />
                  <button className="btn-outline btn-sm w-full" disabled={!sec[w.id]?.code} onClick={() => run(async () => { await warehousesService.addSector(w.id, sec[w.id].code, sec[w.id].name); setSec({ ...sec, [w.id]: { code: '', name: '' } }); }, 'Sector agregado')}>Agregar sector</button></div></div>}
              </div>
            </div>);
        })}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Nuevo depósito' : 'Editar depósito'}>
        {edit && <EntityForm schema={whSchema} defaults={edit === 'new' ? { code: '', name: '', address: '', description: '', notes: '', active: true } : edit} onCancel={() => setEdit(null)}
          fields={[{ name: 'code', label: 'Código', hint: 'Vacío = automático', disabled: edit !== 'new' }, { name: 'name', label: 'Nombre' }, { name: 'address', label: 'Dirección', span: 2 }, { name: 'description', label: 'Descripción', span: 2 }, { name: 'notes', label: 'Observaciones', type: 'textarea', span: 2 }, { name: 'active', label: 'Estado', type: 'checkbox', hint: 'Activo' }]}
          onSubmit={async (v) => { if (edit === 'new') await warehousesService.create(v); else await warehousesService.update(edit.id, v); ui.success('Depósito guardado'); setEdit(null); }} />}
      </Modal>
    </>
  );
}
