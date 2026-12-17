import { get } from './api';
export interface CatalogItem {
  id: string; name: string; brand: string; model: string; size: string; condition: 'Nuevo' | 'Usado'; category: string; price: number; availability: 'Disponible' | 'Pocas unidades' | 'Agotado' | 'Reservada';
  photos: string[]; description: string; specs: [string, string][]; code: string; tread?: number;
}
/** Catálogo público: solo información comercial (sin costos ni proveedores). */
export const catalogService = { list: () => get<CatalogItem[]>('/public/catalog'), get: (id: string) => get<CatalogItem>('/public/catalog/' + id).catch(() => undefined) };
