import type { Payment, Receipt } from '../types';
import { get, post } from './api';
export const paymentsService = {
  list: () => get<Payment[]>('/payments'),
  /** Registra un pago/cobro (parcial o total) y devuelve el recibo generado. */
  register: (refType: 'sale' | 'purchase', refId: string, amount: number, method: string, notes = '') => post<{ payment: Payment; receipt: Receipt }>('/payments', { refType, refId, amount, method, notes }),
};
export const receiptsService = {
  list: (params: { saleId?: string; purchaseId?: string; search?: string } = {}) => get<Receipt[]>('/receipts', params),
  get: (id: string) => get<Receipt>(`/receipts/${id}`),
};
