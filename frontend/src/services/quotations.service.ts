import type { Quotation } from '../types';
import { get, patch, post } from './api';
export const quotationsService = {
  conditions: () => get<{quotationConditions:string}>('/quotations/conditions'),
  list: () => get<Quotation[]>('/quotations'),
  get: (id: string) => get<Quotation>(`/quotations/${id}`),
  create: (dto: any) => post<Quotation>('/quotations', dto),
  update: (id: string, dto: any) => patch<Quotation>(`/quotations/${id}`, dto),
  approve: (id: string) => post<Quotation>(`/quotations/${id}/approve`),
  annul: (id: string) => post<Quotation>(`/quotations/${id}/annul`),
  convert: (id: string, dto: { warehouseId: string; payMethod?: string; type?: string; paid?: number }) => post<{ saleId: string; quotation: Quotation }>(`/quotations/${id}/convert`, dto),
};
