import { api, ensureCsrfToken, get, setCsrfToken } from './api';
import type { AuthUser, UserSessionInfo } from '../types';

export interface AuthResponse {
  user: AuthUser;
  csrfToken: string;
}

export const authService = {
  ensureCsrf: ensureCsrfToken,
  async login(identifier: string, password: string, captchaId: string, answer: string): Promise<AuthUser> {
    await ensureCsrfToken();
    const r = await api.post<AuthResponse>('/auth/login', { identifier, password, captchaId, answer });
    if (r.data?.csrfToken) setCsrfToken(r.data.csrfToken);
    return r.data.user;
  },
  async registerClient(dto: {
    fullName: string;
    email: string;
    phone: string;
    nit?: string;
    city?: string;
    password: string;
  }): Promise<AuthUser> {
    await ensureCsrfToken();
    const r = await api.post<AuthResponse>('/auth/register', dto);
    if (r.data?.csrfToken) setCsrfToken(r.data.csrfToken);
    return r.data.user;
  },
  async refresh(): Promise<AuthUser> {
    await ensureCsrfToken();
    const r = await api.post<AuthResponse>('/auth/refresh', {});
    if (r.data?.csrfToken) setCsrfToken(r.data.csrfToken);
    return r.data.user;
  },
  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout', {});
    } finally {
      setCsrfToken(null);
    }
  },
  async me(): Promise<AuthUser> {
    const r = await api.get<{ user: AuthUser }>('/auth/me');
    return r.data.user;
  },
  async updateProfile(dto: { fullName?: string; phone?: string }): Promise<AuthUser> {
    const r = await api.patch<AuthUser>('/auth/profile', dto);
    return r.data;
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; sessionsRevoked: number; reauthRequired: boolean }> {
    const r = await api.post('/auth/change-password', { currentPassword, newPassword });
    setCsrfToken(null);
    return r.data;
  },
  sessions: () => get<UserSessionInfo[]>('/auth/sessions'),
  revokeSession: async (id: string) => {
    await api.delete(`/auth/sessions/${id}`);
  },
  revokeOtherSessions: async () => {
    const r = await api.post<{ ok: boolean; revokedCount: number }>('/auth/sessions/revoke-others', {});
    return r.data;
  },
};
