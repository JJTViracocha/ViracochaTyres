import type { Product } from '../types';
import { get } from './api';
export interface DashboardStats {
  salesToday: number; salesMonth: number; purchasesMonth: number; productsAvailable: number; newAvailable: number; usedAvailable: number; activeReservations: number; lowStock: number; outOfStock: number;
  receivable: number; payable: number; expensesMonth: number; grossProfit: number | null; cashInMonth: number; cashOutMonth: number; hasSalesMonth: boolean;
  monthly: { mes: string; Ventas: number; Compras: number; Gastos: number; Utilidad: number }[];
  byCategory: { name: string; value: number }[]; topProducts: { name: string; value: number }[]; distribution: { name: string; value: number }[];
  lastSales: { id: string; number: string; customer: string; total: number; status: string }[];
  lastPurchases: { id: string; number: string; supplier: string; total: number; status: string }[];
  lowProducts: Product[]; activity: { date: string; text: string }[];
}
export const dashboardService = {
  stats: () => get<DashboardStats>('/dashboard/stats'),
  notifications: () => get<{ text: string; to: string }[]>('/dashboard/notifications'),
  search: (q: string) => get<{ label: string; sub: string; to: string }[]>('/search', { q }),
};
