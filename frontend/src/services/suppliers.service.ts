import type { Payment, Purchase, Supplier } from '../types';
import { get, makeCrud } from './api';
export const suppliersService = { ...makeCrud<Supplier>('/suppliers'),
  // La administración y los documentos históricos también resuelven contactos de baja.
  list: () => get<Supplier[]>('/suppliers', { active: 'all' }),
  history: (id: string) => get<{ purchases: Purchase[]; payments: Payment[] }>(`/suppliers/${id}/history`) };
