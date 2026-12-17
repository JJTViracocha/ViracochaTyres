import { get, post, patch, put } from './api';
import type { AdminUserRow, PermissionDef, RoleDefinition, UserSessionInfo } from '../types';

export const usersService = {
  list: (q?: { search?: string; role?: string; active?: string }) => get<AdminUserRow[]>('/users', q),
  get: (id: string) => get<AdminUserRow>(`/users/${id}`),
  create: (dto: {
    email: string;
    username?: string;
    fullName: string;
    phone?: string;
    password: string;
    roles: string[];
    isActive?: boolean;
    mustChangePassword?: boolean;
  }) => post<AdminUserRow>('/users', dto),
  update: (
    id: string,
    dto: {
      email?: string;
      username?: string;
      fullName?: string;
      phone?: string;
      isActive?: boolean;
      roles?: string[];
    },
  ) => patch<AdminUserRow>(`/users/${id}`, dto),
  resetPassword: (id: string, newPassword: string, mustChangePassword = true) =>
    post<{ ok: boolean; sessionsRevoked: number }>(`/users/${id}/reset-password`, { newPassword, mustChangePassword }),
  unlock: (id: string) => post<AdminUserRow>(`/users/${id}/unlock`),
  sessions: (id: string) => get<UserSessionInfo[]>(`/users/${id}/sessions`),
  revokeSessions: (id: string) => post<{ ok: boolean; revokedCount: number }>(`/users/${id}/revoke-sessions`),
  roles: () => get<RoleDefinition[]>('/roles'),
  permissions: () => get<PermissionDef[]>('/permissions'),
  updateRolePermissions: (roleId: string, permissionCodes: string[]) =>
    put<RoleDefinition[]>(`/roles/${roleId}/permissions`, { permissionCodes }),
};
