import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodTypeAny } from 'zod';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { Field } from '../common/ui';
import { useUI } from '../../context/UIContext';
import { compressImage } from '../../utils/photos';

export interface FieldDef { name: string; label: string; type?: 'text' | 'number' | 'textarea' | 'select' | 'checkbox' | 'date' | 'email' | 'photos'; options?: (string | { value: string; label: string })[]; span?: 1 | 2 | 3; step?: string; hint?: string; disabled?: boolean; placeholder?: string }

export function EntityForm({ fields, schema, defaults, onSubmit, onCancel, submitLabel = 'Guardar', cols = 2 }: { fields: FieldDef[]; schema: ZodTypeAny; defaults: any; onSubmit: (v: any) => Promise<unknown>; onCancel: () => void; submitLabel?: string; cols?: 2 | 3 }) {
  const { register, handleSubmit, formState: { errors, isSubmitting }, watch, setValue } = useForm<any>({ resolver: zodResolver(schema), defaultValues: defaults });
  const ui = useUI(); const [busy, setBusy] = useState(false);
  const submit = handleSubmit(async (v) => { try { await onSubmit(v); } catch (e: any) { ui.error(e.message || 'Error al guardar'); } });
  const addPhotos = async (name: string, files: FileList | null) => {
    if (!files?.length) return; setBusy(true);
    try { const cur: string[] = watch(name) || []; if (cur.length + files.length > 4) throw new Error("Máximo 4 fotos. Retira una para agregar otra."); const add = await Promise.all([...files].slice(0, 4).map((f) => compressImage(f))); setValue(name, [...cur, ...add]); } catch (e: any) { ui.error(e.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className={`grid gap-4 sm:grid-cols-2 ${cols === 3 ? 'lg:grid-cols-3' : ''}`}>
        {fields.map((f) => {
          const err = (errors as any)[f.name]?.message as string | undefined;
          const common = { disabled: f.disabled, placeholder: f.placeholder };
          let input;
          if (f.type === 'textarea') input = <textarea rows={3} className="input" {...common} {...register(f.name)} />;
          else if (f.type === 'select') input = <select className="input" {...common} {...register(f.name)}>{f.options?.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
          else if (f.type === 'checkbox') input = <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-700" {...register(f.name)} /> {f.hint || 'Sí'}</label>;
          else if (f.type === 'photos') {
            const list: string[] = watch(f.name) || [];
            input = (
              <div className="flex flex-wrap gap-2">
                {list.map((p, i) => (<div key={i} className="relative"><img src={p} className="h-16 w-20 rounded border object-cover" /><button type="button" onClick={() => setValue(f.name, list.filter((_, j) => j !== i))} className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-0.5 text-white"><X className="h-3 w-3" /></button></div>))}
                <label className="flex h-16 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-neutral-400 text-xs text-neutral-500 hover:bg-neutral-50">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}Subir<input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos(f.name, e.target.files); e.target.value = ''; }} />
                </label>
              </div>);
          } else input = <input className="input" type={f.type === 'number' ? 'number' : f.type || 'text'} step={f.type === 'number' ? f.step || 'any' : undefined} {...common} {...register(f.name, f.type === 'number' ? { valueAsNumber: true } : undefined)} />;
          return <Field key={f.name} label={f.type === 'checkbox' ? f.label : f.label} error={err} span={f.span} hint={f.type === 'checkbox' ? undefined : f.hint}>{input}</Field>;
        })}
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-neutral-200 pt-4">
        <button type="button" className="btn-outline" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{submitLabel}</button>
      </div>
    </form>
  );
}
