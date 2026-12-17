import { get } from './api';
import type { Customer, Quotation, Reservation, Sale } from '../types';

export const clientService = {
  summary: () => get<{ customer: Customer | null; reservationsCount: number; quotationsCount: number; salesCount: number }>('/client/summary'),
  reservations: () => get<Reservation[]>('/client/reservations'),
  quotations: () => get<Quotation[]>('/client/quotations'),
  sales: () => get<Sale[]>('/client/sales'),
};
