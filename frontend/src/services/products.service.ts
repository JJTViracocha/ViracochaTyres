import type { Product, UsedTire } from '../types';
import { makeCrud, patch } from './api';
export const productsService = makeCrud<Product>('/products');
export const usedTiresService = { ...makeCrud<UsedTire>('/used-tires'), setStatus: (id: string, status: UsedTire['status']) => patch<UsedTire>(`/used-tires/${id}/status`, { status }) };
