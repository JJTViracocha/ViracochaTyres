import type { Reservation } from '../types';
import { get, post } from './api';
export const reservationsService = {
  list: () => get<Reservation[]>('/reservations'),
  create: (o: { customerId: string; kind: 'unit' | 'qty'; refId: string; qty?: number; warehouseId?: string; due: string; deposit: number; notes: string; method?: string }) => post<Reservation>('/reservations', o),
  confirm: (id: string) => post<Reservation>(`/reservations/${id}/confirm`),
  cancel: (id: string) => post<Reservation>(`/reservations/${id}/cancel`),
  convert: (id: string) => post<{ saleId: string }>(`/reservations/${id}/convert`, {}),
};
