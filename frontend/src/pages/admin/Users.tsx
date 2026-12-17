import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  LockOpen,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useData } from '../../hooks/useData';
import { usersService } from '../../services/users.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { Badge, Field, Loading, PageHeader, Tabs } from '../../components/common/ui';
import { PasswordStrength, evaluatePassword } from '../../components/auth/PasswordStrength';
import type { AdminUserRow, PermissionDef, RoleDefinition, UserSessionInfo } from '../../types';
import { fdt } from '../../utils/format';

export default function UsersPage() {
  const { user: currentUser, hasPermission, hasRole } = useAuth();
  const ui = useUI();

  const canWrite = hasPermission('users.write');
  const canManageRoles = hasPermission('roles.manage');
  const isSuper = hasRole('SUPERADMIN');

  const { data, loading } = useData(async () => {
    const [users, roles, permissions] = await Promise.all([
      usersService.list(),
      usersService.roles(),
      usersService.permissions(),
    ]);
    return { users, roles, permissions };
  });

  const [tab, setTab] = useState('users');
  const [roleFilter, setRoleFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');

  // Modales usuario
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [fFullName, setFFullName] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fUsername, setFUsername] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fPassword, setFPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [fRoles, setFRoles] = useState<string[]>(['VENDEDOR']);
  const [fActive, setFActive] = useState(true);
  const [fMustChange, setFMustChange] = useState(true);
  const [busy, setBusy] = useState(false);

  // Modal reset password
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [resetMustChange, setResetMustChange] = useState(true);

  // Modal sesiones
  const [sessTarget, setSessTarget] = useState<AdminUserRow | null>(null);
  const [sessList, setSessList] = useState<UserSessionInfo[]>([]);
  const [sessLoading, setSessLoading] = useState(false);

  // Edición matriz de permisos
  const [editRole, setEditRole] = useState<RoleDefinition | null>(null);
  const [rolePerms, setRolePerms] = useState<string[]>([]);

  const permsByModule = useMemo(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const p of data?.permissions || []) {
      const arr = map.get(p.module) || [];
      arr.push(p);
      map.set(p.module, arr);
    }
    return [...map.entries()];
  }, [data?.permissions]);

  if (loading || !data) return <Loading />;

  const filteredUsers = data.users.filter((u) => {
    if (roleFilter !== 'Todos' && !u.roles.some((r) => r.code === roleFilter)) return false;
    if (statusFilter === 'Activos' && !u.isActive) return false;
    if (statusFilter === 'Inactivos' && u.isActive) return false;
    if (statusFilter === 'Bloqueados' && (!u.lockedUntil || new Date(u.lockedUntil) <= new Date())) return false;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setFFullName('');
    setFEmail('');
    setFUsername('');
    setFPhone('');
    setFPassword('');
    setFRoles(['VENDEDOR']);
    setFActive(true);
    setFMustChange(true);
    setFormOpen(true);
  };

  const openEdit = (u: AdminUserRow) => {
    setEditing(u);
    setFFullName(u.fullName);
    setFEmail(u.email);
    setFUsername(u.username || '');
    setFPhone(u.phone || '');
    setFPassword('');
    setFRoles(u.roles.map((r) => r.code));
    setFActive(u.isActive);
    setFormOpen(true);
  };

  const toggleRoleSelection = (code: string) => {
    setFRoles((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fFullName.trim().length < 3) return ui.error('Ingrese el nombre completo');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fEmail.trim())) return ui.error('Ingrese un correo electrónico válido');
    if (!fRoles.length) return ui.error('Seleccione al menos un rol');

    if (!editing && !evaluatePassword(fPassword).valid) {
      return ui.error('La contraseña no cumple los requisitos mínimos de seguridad');
    }

    setBusy(true);
    try {
      if (editing) {
        await usersService.update(editing.id, {
          fullName: fFullName.trim(),
          email: fEmail.trim(),
          username: fUsername.trim() || undefined,
          phone: fPhone.trim(),
          isActive: fActive,
          roles: fRoles,
        });
        ui.success('Usuario actualizado');
      } else {
        await usersService.create({
          fullName: fFullName.trim(),
          email: fEmail.trim(),
          username: fUsername.trim() || undefined,
          phone: fPhone.trim(),
          password: fPassword,
          roles: fRoles,
          isActive: fActive,
          mustChangePassword: fMustChange,
        });
        ui.success('Usuario creado correctamente');
      }
      setFormOpen(false);
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (u: AdminUserRow) => {
    const next = !u.isActive;
    const ok = await ui.confirm(
      next
        ? `¿Reactivar la cuenta de ${u.fullName}?`
        : `¿Desactivar la cuenta de ${u.fullName}? Sus sesiones activas se cerrarán de inmediato.`,
      { danger: !next, ok: next ? 'Reactivar' : 'Desactivar' },
    );
    if (!ok) return;
    try {
      await usersService.update(u.id, { isActive: next });
      ui.success(next ? 'Usuario reactivado' : 'Usuario desactivado');
    } catch (err: any) {
      ui.error(err.message);
    }
  };

  const unlockUser = async (u: AdminUserRow) => {
    try {
      await usersService.unlock(u.id);
      ui.success(`Cuenta de ${u.fullName} desbloqueada`);
    } catch (err: any) {
      ui.error(err.message);
    }
  };

  const openSessions = async (u: AdminUserRow) => {
    setSessTarget(u);
    setSessLoading(true);
    try {
      setSessList(await usersService.sessions(u.id));
    } catch (err: any) {
      ui.error(err.message);
      setSessList([]);
    } finally {
      setSessLoading(false);
    }
  };

  const revokeAllUserSessions = async () => {
    if (!sessTarget) return;
    if (!(await ui.confirm(`¿Revocar todas las sesiones activas de ${sessTarget.fullName}?`, { danger: true, ok: 'Revocar sesiones' }))) return;
    setBusy(true);
    try {
      const r = await usersService.revokeSessions(sessTarget.id);
      ui.success(`Se revocaron ${r.revokedCount} sesión(es)`);
      setSessList([]);
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitResetPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (!evaluatePassword(resetPw).valid) return ui.error('La contraseña temporal debe cumplir todos los requisitos de seguridad');
    setBusy(true);
    try {
      const r = await usersService.resetPassword(resetTarget.id, resetPw, resetMustChange);
      ui.success(`Contraseña restablecida (${r.sessionsRevoked} sesiones revocadas)`);
      setResetTarget(null);
      setResetPw('');
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveRolePerms = async () => {
    if (!editRole) return;
    setBusy(true);
    try {
      await usersService.updateRolePermissions(editRole.id, rolePerms);
      ui.success(`Permisos del rol ${editRole.code} actualizados`);
      setEditRole(null);
    } catch (err: any) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Usuarios y control de acceso"
        subtitle="Gestión de cuentas, roles RBAC, permisos de mínimo privilegio y sesiones"
        actions={
          canWrite && tab === 'users' ? (
            <button className="btn-primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Nuevo usuario
            </button>
          ) : undefined
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Usuarios', count: data.users.length },
          { id: 'roles', label: 'Roles y permisos', count: data.roles.length },
        ]}
      />

      {tab === 'users' && (
        <DataTable
          rows={filteredUsers}
          rowKey={(r) => r.id}
          searchText={(r) => `${r.fullName} ${r.email} ${r.username || ''} ${r.roles.map((x) => x.code).join(' ')}`}
          defaultSort={{ key: 'fullName', dir: 'asc' }}
          toolbar={
            <>
              <select className="input w-auto" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="Todos">Todos los roles</option>
                {data.roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code}
                  </option>
                ))}
              </select>
              <select className="input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="Todos">Todos los estados</option>
                <option value="Activos">Activos</option>
                <option value="Inactivos">Inactivos</option>
                <option value="Bloqueados">Bloqueados</option>
              </select>
            </>
          }
          columns={[
            {
              key: 'fullName',
              header: 'Usuario',
              render: (r) => (
                <div>
                  <p className="font-semibold text-neutral-900">{r.fullName}</p>
                  <p className="text-xs text-neutral-500">
                    {r.email}
                    {r.username ? ` · @${r.username}` : ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'roles',
              header: 'Roles',
              value: (r) => r.roles.map((x) => x.code).join(', '),
              render: (r) => (
                <div className="flex flex-wrap gap-1">
                  {r.roles.map((ro) => (
                    <Badge key={ro.code} tone={ro.code === 'SUPERADMIN' ? 'brand' : ro.code === 'CLIENTE' ? 'gray' : 'blue'}>
                      {ro.code}
                    </Badge>
                  ))}
                </div>
              ),
            },
            {
              key: 'isActive',
              header: 'Estado',
              render: (r) => {
                const locked = r.lockedUntil && new Date(r.lockedUntil) > new Date();
                return (
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={r.isActive ? 'green' : 'red'}>{r.isActive ? 'Activo' : 'Inactivo'}</Badge>
                    {locked && <Badge tone="amber">Bloqueado</Badge>}
                  </div>
                );
              },
            },
            {
              key: 'lastLoginAt',
              header: 'Último acceso',
              render: (r) => <span className="text-xs text-neutral-600">{r.lastLoginAt ? fdt(r.lastLoginAt) : 'Nunca'}</span>,
            },
            {
              key: 'activeSessions',
              header: 'Sesiones',
              align: 'center',
              render: (r) => (
                <button
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
                  onClick={(e) => {
                    e.stopPropagation();
                    void openSessions(r);
                  }}
                >
                  <Laptop className="h-3.5 w-3.5" />
                  {r.activeSessions}
                </button>
              ),
            },
            ...(canWrite
              ? [
                  {
                    key: '_a',
                    header: '',
                    sortable: false,
                    align: 'right' as const,
                    render: (r: AdminUserRow) => {
                      const targetIsSuper = r.roles.some((ro) => ro.code === 'SUPERADMIN');
                      const allowed = isSuper || !targetIsSuper;
                      const locked = r.lockedUntil && new Date(r.lockedUntil) > new Date();
                      return (
                        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          {allowed && (
                            <>
                              <button className="btn-outline btn-sm" title="Editar" onClick={() => openEdit(r)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                className="btn-outline btn-sm"
                                title="Restablecer contraseña"
                                onClick={() => {
                                  setResetTarget(r);
                                  setResetPw('');
                                  setResetMustChange(true);
                                }}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </button>
                              {locked && (
                                <button className="btn-outline btn-sm text-amber-700" title="Desbloquear" onClick={() => unlockUser(r)}>
                                  <LockOpen className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {r.id !== currentUser?.id && (
                                <button
                                  className={`btn-outline btn-sm ${r.isActive ? 'text-red-600' : 'text-emerald-700'}`}
                                  title={r.isActive ? 'Desactivar' : 'Reactivar'}
                                  onClick={() => toggleActive(r)}
                                >
                                  {r.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    },
                  },
                ]
              : []),
          ]}
        />
      )}

      {tab === 'roles' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.roles.map((r) => (
            <div key={r.id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone={r.code === 'SUPERADMIN' ? 'brand' : 'blue'}>{r.code}</Badge>
                    <h3 className="mt-2 text-lg font-bold text-neutral-900">{r.name}</h3>
                  </div>
                  <span className="text-xs text-neutral-500">{r.usersCount} usuario(s)</span>
                </div>
                <p className="mt-1.5 text-sm text-neutral-600">{r.description}</p>
                <p className="mt-3 text-xs font-semibold text-neutral-500">
                  {r.permissions.length} permiso(s) asignado(s)
                </p>
                <div className="mt-2 flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                  {r.permissions.map((p) => (
                    <span key={p} className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] text-neutral-700">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
              {canManageRoles && r.code !== 'SUPERADMIN' && (
                <button
                  className="btn-outline btn-sm mt-4 w-full"
                  onClick={() => {
                    setEditRole(r);
                    setRolePerms([...r.permissions]);
                  }}
                >
                  <Shield className="h-3.5 w-3.5" />
                  Configurar permisos
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal crear/editar usuario */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        size="lg"
        title={editing ? `Editar usuario · ${editing.email}` : 'Nuevo usuario'}
      >
        <form onSubmit={submitUser} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre completo">
              <input className="input" value={fFullName} onChange={(e) => setFFullName(e.target.value)} required />
            </Field>
            <Field label="Correo electrónico">
              <input type="email" className="input" value={fEmail} onChange={(e) => setFEmail(e.target.value)} required />
            </Field>
            <Field label="Usuario corto (opcional)">
              <input className="input" value={fUsername} onChange={(e) => setFUsername(e.target.value)} placeholder="ej. j.perez" />
            </Field>
            <Field label="Teléfono">
              <input className="input" value={fPhone} onChange={(e) => setFPhone(e.target.value)} />
            </Field>
          </div>

          {!editing && (
            <div className="space-y-2">
              <Field label="Contraseña inicial">
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    className="input pr-10"
                    value={fPassword}
                    onChange={(e) => setFPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordStrength password={fPassword} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-700"
                  checked={fMustChange}
                  onChange={(e) => setFMustChange(e.target.checked)}
                />
                Exigir cambio de contraseña en el primer inicio de sesión
              </label>
            </div>
          )}

          <div>
            <label className="label">Roles asignados</label>
            <div className="grid gap-2 sm:grid-cols-3">
              {data.roles
                .filter((r) => isSuper || r.code !== 'SUPERADMIN')
                .map((r) => (
                  <label
                    key={r.code}
                    className={`flex cursor-pointer items-start gap-2 rounded-md border p-2.5 text-sm ${
                      fRoles.includes(r.code) ? 'border-brand-600 bg-brand-50/60' : 'border-neutral-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-brand-700"
                      checked={fRoles.includes(r.code)}
                      onChange={() => toggleRoleSelection(r.code)}
                    />
                    <div>
                      <p className="font-semibold text-neutral-900">{r.code}</p>
                      <p className="text-xs text-neutral-500">{r.name}</p>
                    </div>
                  </label>
                ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-700"
              checked={fActive}
              onChange={(e) => setFActive(e.target.checked)}
              disabled={editing?.id === currentUser?.id}
            />
            Cuenta activa
          </label>

          <div className="flex justify-end gap-2 border-t pt-4">
            <button type="button" className="btn-outline" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Guardar cambios' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal restablecer contraseña */}
      <Modal
        open={!!resetTarget}
        onClose={() => setResetTarget(null)}
        size="md"
        title={resetTarget ? `Restablecer contraseña · ${resetTarget.fullName}` : ''}
      >
        <form onSubmit={submitResetPw} className="space-y-4">
          <p className="text-sm text-neutral-600">
            Al restablecer la contraseña de <b>{resetTarget?.email}</b>, todas sus sesiones activas se cerrarán de inmediato.
          </p>
          <Field label="Nueva contraseña temporal">
            <input
              type="password"
              className="input"
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              autoComplete="new-password"
            />
            <PasswordStrength password={resetPw} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-700"
              checked={resetMustChange}
              onChange={(e) => setResetMustChange(e.target.checked)}
            />
            Obligar cambio de contraseña al ingresar
          </label>
          <div className="flex justify-end gap-2 border-t pt-4">
            <button type="button" className="btn-outline" onClick={() => setResetTarget(null)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Restablecer y revocar sesiones
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal sesiones del usuario */}
      <Modal
        open={!!sessTarget}
        onClose={() => setSessTarget(null)}
        size="lg"
        title={sessTarget ? `Sesiones activas · ${sessTarget.fullName}` : ''}
        footer={
          sessTarget && (
            <>
              <button className="btn-outline" onClick={() => setSessTarget(null)}>
                Cerrar
              </button>
              {canWrite && sessList.length > 0 && (
                <button className="btn-danger" disabled={busy} onClick={revokeAllUserSessions}>
                  <Trash2 className="h-4 w-4" />
                  Revocar todas las sesiones
                </button>
              )}
            </>
          )
        }
      >
        {sessLoading ? (
          <p className="py-8 text-center text-sm text-neutral-400">Cargando sesiones…</p>
        ) : !sessList.length ? (
          <p className="py-8 text-center text-sm text-neutral-500">Este usuario no tiene sesiones activas.</p>
        ) : (
          <div className="divide-y">
            {sessList.map((s) => (
              <div key={s.id} className="py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{s.ipAddress || 'IP local'}</span>
                  <span className="text-xs text-neutral-500">Expira: {fdt(s.expiresAt)}</span>
                </div>
                <p className="truncate text-xs text-neutral-500">{s.userAgent || 'Navegador'}</p>
                <p className="text-xs text-neutral-400">Creada: {fdt(s.createdAt)} · Último uso: {fdt(s.lastUsedAt)}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal matriz de permisos del rol */}
      <Modal
        open={!!editRole}
        onClose={() => setEditRole(null)}
        size="xl"
        title={editRole ? `Permisos del rol ${editRole.code} (${editRole.name})` : ''}
        footer={
          <>
            <button className="btn-outline" onClick={() => setEditRole(null)}>
              Cancelar
            </button>
            <button className="btn-primary" disabled={busy} onClick={saveRolePerms}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Guardar matriz de permisos
            </button>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          {permsByModule.map(([mod, perms]) => (
            <div key={mod} className="rounded-lg border p-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-800">{mod}</p>
              <div className="space-y-1.5">
                {perms.map((p) => (
                  <label key={p.code} className="flex cursor-pointer items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-brand-700"
                      checked={rolePerms.includes(p.code)}
                      onChange={() =>
                        setRolePerms((prev) => (prev.includes(p.code) ? prev.filter((x) => x !== p.code) : [...prev, p.code]))
                      }
                    />
                    <div>
                      <p className="font-medium text-neutral-900">{p.name}</p>
                      <p className="text-xs text-neutral-500">{p.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
