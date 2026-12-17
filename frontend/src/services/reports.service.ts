import { get } from './api';

export interface ReportFilters { from?: string; to?: string; category?: string; productId?: string; customerId?: string; supplierId?: string }
export interface ReportResult { title: string; columns: string[]; rows: (string | number)[][]; totals?: (string | number)[] }
export interface ReportDef { id: string; title: string; description: string; filters: ('dates' | 'category' | 'product' | 'customer' | 'supplier')[] }

export const reportsService = { list: () => get<ReportDef[]>('/reports'), run: (id: string, f: ReportFilters) => get<ReportResult>('/reports/' + id, f as Record<string, unknown>) };
