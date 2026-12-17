import type { Customer, Payment, Sale, SaleReturn } from '../types';
import { get, makeCrud } from './api';
export const customersService = { ...makeCrud<Customer>('/customers'),
  // La administración y los documentos históricos también resuelven contactos de baja.
  list: () => get<Customer[]>('/customers', { active: 'all' }),
  history: (id: string) => get<{ sales: Sale[]; payments: Payment[]; returns: SaleReturn[] }>(`/customers/${id}/history`) };
