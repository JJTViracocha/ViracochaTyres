import type { Sale, SaleReturn, Warranty } from '../types';
import { get, post } from './api';
export const salesService = {
  list: () => get<Sale[]>('/sales'),
  returns: () => get<SaleReturn[]>('/sales/returns'),
  warranties: () => get<Warranty[]>('/sales/warranties'),
  claimWarranty: (id: string) => post(`/sales/warranties/${id}/claim`),
  create: (dto: any) => post<Sale>('/sales', dto),
  annul: (id: string, reason: string) => post<Sale>(`/sales/${id}/annul`, { reason }),
  createReturn: (o: { saleId: string; itemId: string; qty: number; reason: string }) => post<SaleReturn>('/sales/returns', o),
  /** Revisión de una devolución: reingresar a inventario o descartar */
  reviewReturn: (id: string, resolution: 'Reingresado' | 'Descartado', notes = '') => post<SaleReturn>(`/sales/returns/${id}/review`, { resolution, notes }),
};
