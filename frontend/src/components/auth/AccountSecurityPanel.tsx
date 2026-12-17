import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, KeyRound, Laptop, Loader2, LogOut, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { authService } from '../../services/auth.service';
import type { UserSessionInfo } from '../../types';
import { Badge, Field } from '../common/ui';
import { PasswordStrength, evaluatePassword } from './PasswordStrength';
import { fdt } from '../../utils/format';

export function AccountSecurityPanel() {
  const { user, setUser } = useAuth();
  const ui = useUI();
  const nav = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [busySess, setBusySess] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || '');
    }
  }, [user]);

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      setSessions(await authService.sessions());
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  if (!user) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      ui.error('El nombre completo debe tener al menos 3 caracteres');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
      setUser(updated);
      ui.success('Perfil actualizado');
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!curPw) {
      ui.error('Ingrese su contraseña actual');
      return;
    }
    if (!evaluatePassword(newPw).valid) {
      ui.error('La nueva contraseña no cumple los requisitos mínimos de seguridad');
      return;
    }
    if (newPw !== confPw) {
      ui.error('Las contraseñas nuevas no coinciden');
      return;
    }
    setSavingPw(true);
    try {
      await authService.changePassword(curPw, newPw);
      setUser(null);
      ui.success('Contraseña actualizada. Todas sus sesiones fueron revocadas; inicie sesión nuevamente.');
      nav('/login', { replace: true });
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const revokeOne = async (id: string) => {
    if (!(await ui.confirm('¿Cerrar esta sesión remota?', { danger: true, ok: 'Revocar sesión' }))) return;
    setBusySess(true);
    try {
      await authService.revokeSession(id);
      ui.success('Sesión revocada');
      await loadSessions();
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusySess(false);
    }
  };

  const revokeOthers = async () => {
    if (!(await ui.confirm('¿Cerrar todas las demás sesiones activas en otros dispositivos?', { danger: true, ok: 'Cerrar otras sesiones' }))) return;
    setBusySess(true);
    try {
      const r = await authService.revokeOtherSessions();
      ui.success(`Se cerraron ${r.revokedCount} otra(s) sesión(es)`);
      await loadSessions();
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusySess(false);
    }
  };

  return (
    <div className="space-y-6">
      {user.mustChangePassword && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Cambio de contraseña obligatorio</p>
            <p className="mt-0.5">Su contraseña fue restablecida por un administrador. Por seguridad, defina una nueva contraseña personal.</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="card p-5">
          <div className="mb-4 flex items-center gap-2 border-b pb-3">
            <ShieldCheck className="h-5 w-5 text-brand-700" />
            <h2 className="text-base font-bold text-neutral-900">Información de cuenta</h2>
          </div>
          <div className="space-y-3">
            <Field label="Correo electrónico">
              <input className="input" value={user.email} disabled />
            </Field>
            {user.username && (
              <Field label="Usuario">
                <input className="input" value={user.username} disabled />
              </Field>
            )}
            <Field label="Nombre completo">
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </Field>
            <Field label="Teléfono / WhatsApp">
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ej. 70000000" />
            </Field>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {user.roles.map((r) => (
                <Badge key={r} tone="brand">{r}</Badge>
              ))}
            </div>
            <div className="pt-2">
              <button type="submit" className="btn-primary" disabled={savingProfile}>
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Guardar perfil
              </button>
            </div>
          </div>
        </form>

        <form onSubmit={changePassword} className="card p-5">
          <div className="mb-4 flex items-center gap-2 border-b pb-3">
            <KeyRound className="h-5 w-5 text-brand-700" />
            <h2 className="text-base font-bold text-neutral-900">Cambiar contraseña</h2>
          </div>
          <div className="space-y-3">
            <Field label="Contraseña actual">
              <div className="relative">
                <input
                  type={showCur ? 'text' : 'password'}
                  className="input pr-10"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                  autoComplete="current-password"
                />
                <button type="button" onClick={() => setShowCur(!showCur)} className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700">
                  {showCur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <Field label="Nueva contraseña">
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  className="input pr-10"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  autoComplete="new-password"
                />
                <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700">
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <PasswordStrength password={newPw} />
            </Field>
            <Field label="Confirmar nueva contraseña">
              <input
                type={showNew ? 'text' : 'password'}
                className="input"
                value={confPw}
                onChange={(e) => setConfPw(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <p className="text-xs text-neutral-500">Al cambiar la contraseña se cerrarán todas las sesiones activas por seguridad.</p>
            <button type="submit" className="btn-primary" disabled={savingPw}>
              {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Actualizar contraseña
            </button>
          </div>
        </form>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Laptop className="h-5 w-5 text-brand-700" />
            <div>
              <h2 className="text-base font-bold text-neutral-900">Sesiones activas</h2>
              <p className="text-xs text-neutral-500">Dispositivos con sesión vigente en su cuenta</p>
            </div>
          </div>
          {sessions.length > 1 && (
            <button type="button" className="btn-outline btn-sm text-red-600" disabled={busySess} onClick={revokeOthers}>
              <LogOut className="h-3.5 w-3.5" />
              Cerrar otras sesiones
            </button>
          )}
        </div>

        {loadingSessions ? (
          <p className="py-6 text-center text-sm text-neutral-400">Cargando sesiones…</p>
        ) : !sessions.length ? (
          <p className="py-6 text-center text-sm text-neutral-500">No hay sesiones registradas.</p>
        ) : (
          <div className="divide-y">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-900">{s.ipAddress || 'IP local'}</span>
                    {s.current && <Badge tone="green">Sesión actual</Badge>}
                  </div>
                  <p className="truncate text-xs text-neutral-500">{s.userAgent || 'Navegador web'}</p>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    Iniciada: {fdt(s.createdAt)} · Último uso: {fdt(s.lastUsedAt)}
                  </p>
                </div>
                {!s.current && (
                  <button
                    type="button"
                    className="btn-outline btn-sm text-red-600"
                    disabled={busySess}
                    onClick={() => revokeOne(s.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revocar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
