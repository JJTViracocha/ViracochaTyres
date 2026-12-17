import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AccessDenied({ embedded = false, requiredPermissions }: { embedded?: boolean; requiredPermissions?: string[] }) {
  const { user, isAdminStaff } = useAuth();

  return (
    <div className={embedded ? 'py-16 text-center' : 'flex min-h-screen items-center justify-center bg-neutral-100 p-4'}>
      <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-neutral-900">Acceso denegado</h1>
        <p className="mt-2 text-sm text-neutral-600">
          No cuenta con los permisos necesarios para acceder a esta sección o realizar esta operación.
        </p>
        {user && (
          <p className="mt-3 rounded bg-neutral-50 px-3 py-2 text-xs text-neutral-500">
            Sesión: <b>{user.fullName}</b> · Roles: {user.roles.join(', ')}
          </p>
        )}
        {requiredPermissions && requiredPermissions.length > 0 && (
          <p className="mt-2 text-xs text-neutral-400">Permisos requeridos: {requiredPermissions.join(', ')}</p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn-outline">
            <ArrowLeft className="h-4 w-4" />
            Sitio público
          </Link>
          {isAdminStaff ? (
            <Link to="/admin" className="btn-primary">Ir al Dashboard</Link>
          ) : user ? (
            <Link to="/mi-cuenta" className="btn-primary">Ir a Mi cuenta</Link>
          ) : (
            <Link to="/login" className="btn-primary">Iniciar sesión</Link>
          )}
        </div>
      </div>
    </div>
  );
}
