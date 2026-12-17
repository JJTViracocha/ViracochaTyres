import { get } from './api';
import type { AuditLogRow } from '../types';

export const auditService = {
  list: (q?: { module?: string; action?: string; outcome?: string; search?: string; from?: string; to?: string; limit?: number }) =>
    get<AuditLogRow[]>('/audit', q),
};
