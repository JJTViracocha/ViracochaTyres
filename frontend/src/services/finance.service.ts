import type { CashMovement, Expense } from '../types';
import { get, del, post } from './api';
export interface CashSummary { open: boolean; opening: number; openedAt: string; session: number; income: number; expense: number; balance: number; movements: CashMovement[]; history: { session: number; openedAt: string; closedAt: string; opening: number; closing: number }[] }
export const expensesService = {
  list: () => get<Expense[]>('/expenses'),
  create: (dto: Omit<Expense, 'id' | 'active'>) => post<Expense>('/expenses', dto),
  remove: async (id: string) => { await del(`/expenses/${id}`); },
};
export const financeService = {
  cash: () => get<CashSummary>('/cash'),
  allMovements: () => get<CashMovement[]>('/cash/movements'),
  open: (opening: number) => post('/cash/open', { opening }),
  close: () => post('/cash/close'),
  manual: (type: 'Ingreso' | 'Egreso', concept: string, amount: number) => post('/cash/manual', { type, concept, amount }),
};
