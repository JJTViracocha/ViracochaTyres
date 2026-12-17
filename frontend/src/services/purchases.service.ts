import type { Purchase, PurchaseItem } from '../types';
import { get, post } from './api';
export const purchasesService = {
  list: () => get<Purchase[]>('/purchases'),
  /** Registra la compra; receiveNow recibe toda la mercadería (actualiza inventario) y paid registra un pago inicial. */
  create: (dto: any, o: { receiveNow: boolean; paid: number; method: string }) => post<Purchase>('/purchases', { ...dto, ...o }),
  receive: (id: string, lines: { itemId: string; received: number; damaged: number }[], note: string, locationId?: string) => post<Purchase>(`/purchases/${id}/receive`, { lines, note, locationId: locationId || undefined }),
  annul: (id: string) => post<Purchase>(`/purchases/${id}/annul`),
};
export type { PurchaseItem };
