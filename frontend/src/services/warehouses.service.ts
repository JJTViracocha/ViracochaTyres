import type { FlatLocation, Warehouse } from '../types';
import { get, makeCrud, patch, post } from './api';
export const warehousesService = {
  ...makeCrud<Warehouse>('/warehouses'),
  locations: () => get<FlatLocation[]>('/locations'),
  addSector: (wid: string, code: string, name: string) => post<Warehouse>(`/warehouses/${wid}/sectors`, { code, name }),
  updateSector: (id: string, dto: { name?: string; active?: boolean; notes?: string }) => patch<Warehouse>(`/sectors/${id}`, dto),
  addLocation: (sectorId: string, dto: { code: string; row?: string; position?: string; description?: string }) => post<Warehouse>(`/sectors/${sectorId}/locations`, dto),
  updateLocation: (id: string, dto: { active?: boolean; row?: string; position?: string; description?: string }) => patch<Warehouse>(`/locations/${id}`, dto),
};
