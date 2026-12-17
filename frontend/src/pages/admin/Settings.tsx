import { useAuth } from '../../context/AuthContext';
import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Field, Loading, PageHeader } from '../../components/common/ui';
import { settingsService } from '../../services/settings.service';
import { API_URL } from '../../services/api';
import { useUI } from '../../context/UIContext';
import { useData } from '../../hooks/useData';

const FIELDS: [string, string][] = [['name', 'Nombre de la empresa'], ['slogan', 'Eslogan'], ['phone', 'Teléfono'], ['email', 'Correo'], ['address', 'Dirección'], ['whatsapp', 'WhatsApp (solo dígitos, con código de país: 59170000000)'], ['whatsappLabel', 'WhatsApp (texto visible)'], ['hours', 'Horario de atención'], ['nit', 'NIT (opcional)']];
export default function SettingsPage() {
  const canEdit = useAuth().hasPermission('settings.write');
  const ui = useUI(); const { data, loading } = useData(() => settingsService.get()); const [f, setF] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data as any); }, [data]);
  if (loading || !data) return <Loading />;
  const save = async () => {
    if (!f.name?.trim()) return ui.error('Ingrese el nombre de la empresa');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return ui.error('Correo de empresa inválido');
    if (!/^\+?(?:[ -]*\d){6,15}$/.test(f.phone)) return ui.error('Teléfono de empresa inválido');
    if (!/^\d{7,15}$/.test(f.whatsapp)) return ui.error('WhatsApp debe contener solo dígitos');
    setBusy(true); try { await settingsService.update(f as any); ui.success('Datos de la empresa guardados'); } catch (e: any) { ui.error(e.message); } finally { setBusy(false); } };
  return (
    <>
      <PageHeader title="Configuración" subtitle="Datos de la empresa usados en el sitio público, recibos, cotizaciones y reportes" actions={canEdit && <button className="btn-primary" disabled={busy} onClick={save}><Save className="h-4 w-4" />Guardar cambios</button>} />
      <div className="card max-w-3xl p-5"><div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(([k, l]) => <Field key={k} label={l} span={k === 'address' || k === 'hours' ? 2 : 1}><input disabled={!canEdit} className="input" value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
        <Field label="Condiciones comerciales de las cotizaciones" span={2}><textarea disabled={!canEdit} rows={3} className="input" value={f.quotationConditions || ''} onChange={(e) => setF({ ...f, quotationConditions: e.target.value })} /></Field></div></div>
      <div className="card mt-4 max-w-3xl p-5 text-sm text-neutral-600"><h3 className="font-semibold text-neutral-900">Conexión con el servidor</h3>
        <p className="mt-1">Este frontend consulta la API REST en <code className="rounded bg-neutral-100 px-1">{API_URL}</code> (variable <code>VITE_API_URL</code>). Los datos se guardan en PostgreSQL. La documentación Swagger está en <code>/api/docs</code> del backend.</p></div>
    </>
  );
}
