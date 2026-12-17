import { useAuth } from '../../context/AuthContext';
import { ReactNode, useState } from 'react';
import { Pencil, Plus, Trash2, RotateCcw } from 'lucide-react';
import type { ZodTypeAny } from 'zod';
import { Column, DataTable } from '../tables/DataTable';
import { EntityForm, FieldDef } from '../forms/EntityForm';
import { Modal } from '../modals/Modal';
import { PageHeader, Status, Loading } from './ui';
import { useData } from '../../hooks/useData';
import { useUI } from '../../context/UIContext';

interface Props<T extends { id: string; active?: boolean }> {
  writePermission: string;
  title: string; subtitle?: string; singular: string;
  service: { list: () => Promise<T[]>; create: (d: any) => Promise<unknown>; update: (id: string, d: any) => Promise<unknown>; remove: (id: string) => Promise<void>; restore: (id: string) => Promise<void> };
  columns: Column<T>[]; fields: FieldDef[]; schema: ZodTypeAny; defaults: any; searchText: (r: T) => string;
  rowActions?: (r: T) => ReactNode; filter?: (r: T, f: string) => boolean; filterOptions?: string[]; formSize?: 'md' | 'lg'; cols?: 2 | 3; extra?: ReactNode;
}
export function CrudPage<T extends { id: string; active?: boolean }>(p: Props<T>) {
  const canWrite = useAuth().hasPermission(p.writePermission);
  const { data, loading, error } = useData(p.service.list);
  const ui = useUI(); const [edit, setEdit] = useState<T | 'new' | null>(null); const [f, setF] = useState('Todos'); const [showInactive, setShowInactive] = useState(false);
  if (error) return <p role="alert">{error}</p>;
  if (loading || !data) return <Loading />;
  const rows = data.filter((r) => (showInactive || r.active !== false) && (f === 'Todos' || !p.filter || p.filter(r, f)));
  const del = async (r: T) => { if (await ui.confirm(`¿Desactivar este registro de ${p.singular}? Se conserva su historial.`, { danger: true, ok: 'Desactivar' })) { try { await p.service.remove(r.id); ui.success('Registro desactivado'); } catch (e: any) { ui.error(e.message); } } };
  const columns: Column<T>[] = [...p.columns, { key: '_a', header: '', sortable: false, align: 'right', render: (r) => (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {p.rowActions?.(r)}
      {canWrite && <>
      <button className="btn-outline btn-sm" title="Editar" onClick={() => setEdit(r)}><Pencil className="h-3.5 w-3.5" /></button>
      {r.active === false ? <button className="btn-outline btn-sm" title="Reactivar" onClick={async () => { try { await p.service.restore(r.id); } catch (e: any) { return ui.error(e.message); } ui.success('Registro reactivado'); }}><RotateCcw className="h-3.5 w-3.5" /></button>
        : <button className="btn-outline btn-sm text-red-600" title="Desactivar" onClick={() => del(r)}><Trash2 className="h-3.5 w-3.5" /></button>}
      </>}
    </div>) }];
  const save = async (v: any) => {
    if (edit === 'new') await p.service.create(v); else if (edit) await p.service.update(edit.id, v);
    ui.success(edit === 'new' ? `${p.singular} registrado correctamente` : 'Cambios guardados'); setEdit(null);
  };
  return (
    <>
      <PageHeader title={p.title} subtitle={p.subtitle} actions={canWrite && <button className="btn-primary" onClick={() => setEdit('new')}><Plus className="h-4 w-4" />Nuevo {p.singular}</button>} />
      {p.extra}
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} searchText={p.searchText} defaultSort={{ key: p.columns[0].key, dir: 'asc' }}
        rowClass={(r) => (r.active === false ? 'opacity-50' : '')}
        toolbar={<>
          {p.filterOptions && <select className="input w-auto" value={f} onChange={(e) => setF(e.target.value)}><option>Todos</option>{p.filterOptions.map((o) => <option key={o}>{o}</option>)}</select>}
          <label className="flex items-center gap-1.5 text-xs text-neutral-500"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />Mostrar inactivos</label></>} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? `Nuevo ${p.singular}` : `Editar ${p.singular}`} size={p.formSize || 'md'}>
        {edit && <EntityForm fields={p.fields} schema={p.schema} defaults={edit === 'new' ? p.defaults : edit} onSubmit={save} onCancel={() => setEdit(null)} cols={p.cols} />}
      </Modal>
    </>
  );
}
export const ActiveBadge = ({ r }: { r: { active?: boolean } }) => <Status value={r.active === false ? 'Inactivo' : 'Activo'} />;
