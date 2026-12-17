import type { Movement, StockRow, Transfer } from '../types';
import { get, post } from './api';
export const inventoryService = {
  stock: (params: { warehouseId?: string; sectorId?: string; locationId?: string } = {}) => get<StockRow[]>('/inventory/stock', params),
  summary: () => get<{ warehouseId: string; warehouse: string; units: number; reserved: number; usedTires: number; products: number }[]>('/inventory/summary'),
  movements: () => get<Movement[]>('/inventory/movements'),
  /** Entrada o salida manual en un depósito/ubicación. El backend impide cantidades negativas. */
  adjust: (productId: string, warehouseId: string, type: 'Entrada' | 'Salida', qty: number, reason: string, locationId?: string) => post('/inventory/adjust', { productId, warehouseId, type, qty, reason, locationId: locationId || undefined }),
  transfers: () => get<Transfer[]>('/transfers'),
  transfer: (dto: { fromWarehouseId: string; toWarehouseId: string; toLocationId?: string; fromLocationId?: string; productId?: string; usedTireId?: string; qty?: number; notes?: string }) => post('/transfers', dto),
};
