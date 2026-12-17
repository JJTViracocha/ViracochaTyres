import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../types';
import { authService } from '../services/auth.service';
import { registerSessionExpiredHandler } from '../services/api';

const ADMIN_PANEL_ROLES = new Set(['SUPERADMIN', 'ADMIN', 'VENDEDOR', 'INVENTARIO', 'CAJERO', 'GERENTE', 'CONTADOR', 'AUDITOR']);

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdminStaff: boolean;
  isClient: boolean;
  hasRole: (role: string) => boolean;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (perms: string[]) => boolean;
  login: (identifier: string, password: string, captchaId: string, answer: string) => Promise<AuthUser>;
  register: (dto: { fullName: string; email: string; phone: string; nit?: string; city?: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  setUser: (u: AuthUser | null) => void;
}

const Auth = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      await authService.ensureCsrf();
      try {
        const me = await authService.me();
        setUser(me);
      } catch {
        try {
          const refreshed = await authService.refresh();
          setUser(refreshed);
        } catch {
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    registerSessionExpiredHandler(() => setUser(null));
    void bootstrap();
  }, [bootstrap]);

  const login = async (identifier: string, password: string, captchaId: string, answer: string) => {
    const u = await authService.login(identifier, password, captchaId, answer);
    setUser(u);
    return u;
  };

  const register = async (dto: { fullName: string; email: string; phone: string; nit?: string; city?: string; password: string }) => {
    const u = await authService.registerClient(dto);
    setUser(u);
    return u;
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const me = await authService.me();
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    }
  };

  const isAuthenticated = !!user;
  const isAdminStaff = !!user?.roles.some((r) => ADMIN_PANEL_ROLES.has(r));
  const isClient = !!user && user.roles.includes('CLIENTE') && !isAdminStaff;

  const hasRole = (role: string) => !!user?.roles.includes(role);
  const hasPermission = (perm: string) => !!user && (user.roles.includes('SUPERADMIN') || user.permissions.includes(perm));
  const hasAnyPermission = (perms: string[]) => perms.some((p) => hasPermission(p));

  return (
    <Auth.Provider
      value={{
        user,
        loading,
        isAuthenticated,
        isAdminStaff,
        isClient,
        hasRole,
        hasPermission,
        hasAnyPermission,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </Auth.Provider>
  );
}
