import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PRODUCT_INC, TIRE_INC, toProduct, toTire } from '../../common/mappers';

export interface CatalogItem {
  id: string; name: string; brand: string; model: string; size: string; condition: 'Nuevo' | 'Usado'; category: string; price: number; availability: 'Disponible' | 'Pocas unidades' | 'Agotado' | 'Reservada';
  photos: string[]; description: string; specs: [string, string][]; code: string; tread?: number;
}
/** Catálogo público: solo información comercial (sin costos ni proveedores) y refleja el inventario local. */
export function buildCatalog(d: any): CatalogItem[] {
  const prods: CatalogItem[] = d.products.filter((p) => p.active && p.published).map((p) => ({
    id: p.id, code: p.code, name: p.name, brand: p.brand, model: p.model, size: p.size, condition: 'Nuevo', category: p.category === 'Llanta nueva' ? 'Llantas nuevas' : p.category + 's', price: p.price,
    availability: p.stock === 0 ? 'Agotado' : p.stock <= p.minStock ? 'Pocas unidades' : 'Disponible', photos: p.photos, description: p.description,
    specs: ([['Marca', p.brand], ['Modelo', p.model], ['Medida', p.size], ['Aplicación', p.application || ''], ['Construcción', p.construction || ''], ['Índice de carga', p.loadIndex || ''], ['Índice de velocidad', p.speedIndex || ''], ['Unidades disponibles', String(p.stock)]] as [string, string][]).filter((x) => x[1]),
  }));
  const used: CatalogItem[] = d.usedTires.filter((t) => t.active && t.published && (t.status === 'Disponible' || t.status === 'Reservada')).map((t) => ({
    id: t.id, code: t.code, name: `${t.brand} ${t.model} ${t.size}`, brand: t.brand, model: t.model, size: t.size, condition: 'Usado', category: 'Llantas usadas', price: t.price, availability: t.status === 'Disponible' ? 'Disponible' : 'Reservada',
    photos: t.photos, description: `Llanta usada individual, código ${t.code}.`, tread: t.treadMm,
    specs: [['Código', t.code], ['Marca', t.brand], ['Modelo', t.model], ['Medida', t.size], ['Aplicación', t.application], ['Construcción', t.construction], ['Trilla', `${t.treadMm} mm`], ['Estado general', t.overall], ['Reparaciones', t.repairs]],
  }));
  return [...used, ...prods];
}
@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService) {}
  async list(id?: string) {
    const where = { active: true, published: true, ...(id ? { id } : {}) };
    const [products, tires] = await Promise.all([
      this.prisma.product.findMany({ where, include: PRODUCT_INC, orderBy: { code: 'asc' } }),
      this.prisma.usedTire.findMany({
        where: { ...where, status: { in: ['Disponible', 'Reservada'] } },
        include: TIRE_INC, orderBy: { code: 'asc' },
      }),
    ]);
    return buildCatalog({ products: products.map(toProduct), usedTires: tires.map(toTire) });
  }
  async get(id: string) { return (await this.list(id))[0]; }
}
