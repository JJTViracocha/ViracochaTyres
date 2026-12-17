import type { ButtonHTMLAttributes } from 'react';
import { useAuth } from '../../context/AuthContext';

export function PermissionButton({ permission, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { permission: string | string[] }) {
  const { hasPermission } = useAuth();
  const allowed = Array.isArray(permission) ? permission.every(hasPermission) : hasPermission(permission);
  return allowed ? <button {...props} /> : null;
}
