import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { loadSnapshot } from '../../common/snapshot';
import { bs, fdate, fdt, round2 } from '../../common/fmt';
import { landedUnit, purchaseBalance, purchaseTotals, saleBalance } from '../../common/calc';
import type { AuthUser } from '../auth/auth.types';

const REPORT_REQUIRED_PERMS: Record<string, string[]> = {
  inventario: ['inventory.read'],
  nuevas: ['purchases.read'],
  usadas: ['purchases.read'],
  categoria: ['purchases.read'],
  compras: ['purchases.read'],
  importaciones: ['purchases.read'],
  ventas: ['sales.read'],
  'ventas-periodo': ['sales.read'],
  clientes: ['customers.read'],
  proveedores: ['suppliers.read'],
  cxc: ['sales.read'],
  cxp: ['purchases.read'],
  movimientos: ['inventory.read'],
  'mas-vendidos': ['sales.read'],
  rentabilidad: ['finance.read', 'sales.read'],
  gastos: ['finance.read'],
  caja: ['finance.read'],
};

const canViewReport = (id: string, user?: AuthUser) => {
  if (!user || user.roles.includes('SUPERADMIN')) return true;
  const req = REPORT_REQUIRED_PERMS[id] || [];
  return req.every((p) => user.permissions.includes(p));
};

export interface ReportFilters { from?: string; to?: string; category?: string; productId?: string; customerId?: string; supplierId?: string }
export interface ReportResult { title: string; columns: string[]; rows: (string | number)[][]; totals?: (string | number)[] }
export interface ReportDef { id: string; title: string; description: string; filters: ('dates' | 'category' | 'product' | 'customer' | 'supplier')[] }

export const REPORTS: ReportDef[] = [
  { id: 'inventario', title: 'Inventario general', description: 'Existencias por producto y llantas usadas', filters: ['category'] },
  { id: 'nuevas', title: 'Llantas nuevas', description: 'Stock, costo y precio de llantas nuevas', filters: [] },
  { id: 'usadas', title: 'Llantas usadas', description: 'Unidades individuales con trilla y estado', filters: [] },
  { id: 'categoria', title: 'Existencias por categoría', description: 'Unidades y valor por categoría', filters: [] },
  { id: 'compras', title: 'Compras', description: 'Historial de compras', filters: ['dates', 'supplier'] },
  { id: 'importaciones', title: 'Importaciones', description: 'Compras con gastos de importación', filters: ['dates', 'supplier'] },
  { id: 'ventas', title: 'Ventas', description: 'Detalle de ventas', filters: ['dates', 'customer'] },
  { id: 'ventas-periodo', title: 'Ventas por período', description: 'Resumen mensual de ventas', filters: ['dates'] },
  { id: 'clientes', title: 'Clientes', description: 'Clientes con compras y saldos', filters: [] },
  { id: 'proveedores', title: 'Proveedores', description: 'Proveedores con compras y saldos', filters: [] },
  { id: 'cxc', title: 'Cuentas por cobrar', description: 'Ventas con saldo pendiente', filters: ['customer'] },
  { id: 'cxp', title: 'Cuentas por pagar', description: 'Compras con saldo pendiente', filters: ['supplier'] },
  { id: 'movimientos', title: 'Movimientos de inventario', description: 'Entradas, salidas y ajustes', filters: ['dates', 'product'] },
  { id: 'mas-vendidos', title: 'Productos más vendidos', description: 'Ranking por unidades vendidas', filters: ['dates'] },
  { id: 'rentabilidad', title: 'Rentabilidad', description: 'Ingreso, costo y utilidad por venta', filters: ['dates'] },
  { id: 'gastos', title: 'Gastos', description: 'Gastos operativos', filters: ['dates'] },
  { id: 'caja', title: 'Caja', description: 'Movimientos de caja', filters: ['dates'] },
];
const inRange = (date: string, f: ReportFilters) => (!f.from || date.slice(0, 10) >= f.from) && (!f.to || date.slice(0, 10) <= f.to);
const sum = (rows: (string | number)[][], i: number) => round2(rows.reduce((a, r) => a + Number(r[i] || 0), 0));
const m = bs; void fdate; void landedUnit;

export function buildReport(id: string, d: any, f: ReportFilters): ReportResult {
  const cust = (x: string) => d.customers.find((c) => c.id === x)?.name || '—';
  const sup = (x: string) => d.suppliers.find((c) => c.id === x)?.name || '—';
  const prods = d.products.filter((p) => p.active);
  switch (id) {
    case 'inventario': {
      const rows: (string | number)[][] = [];
      prods.filter((p) => !f.category || p.category === f.category).forEach((p) => rows.push([p.code, p.name, p.category, p.brand, p.size, p.stock, p.reserved, p.stock + p.reserved, p.location]));
      if (!f.category || f.category === 'Llanta usada') d.usedTires.filter((t) => t.active && t.status !== 'Vendida').forEach((t) => rows.push([t.code, `${t.brand} ${t.model}`, 'Llanta usada', t.brand, t.size, t.status === 'Disponible' ? 1 : 0, t.status === 'Reservada' ? 1 : 0, 1, t.location]));
      return { title: 'Inventario general', columns: ['Código', 'Producto', 'Categoría', 'Marca', 'Medida', 'Disponible', 'Reservado', 'Total', 'Ubicación'], rows, totals: ['', 'TOTAL', '', '', '', sum(rows, 5), sum(rows, 6), sum(rows, 7), ''] };
    }
    case 'nuevas': {
      const rows = prods.filter((p) => p.category === 'Llanta nueva').map((p) => [p.code, p.brand, p.model, p.size, p.application || '', p.stock, m(p.cost), m(p.price), m(p.stock * p.cost)]);
      return { title: 'Llantas nuevas', columns: ['Código', 'Marca', 'Modelo', 'Medida', 'Aplicación', 'Stock', 'Costo', 'Precio sugerido', 'Valor stock'], rows, totals: ['', 'TOTAL', '', '', '', sum(rows, 5), '', '', m(prods.filter((p) => p.category === 'Llanta nueva').reduce((a, p) => a + p.stock * p.cost, 0))] };
    }
    case 'usadas': {
      const rows = d.usedTires.filter((t) => t.active).map((t) => [t.code, t.brand, t.model, t.size, t.treadMm, t.overall, t.status, t.purchasePrice, t.price]);
      return { title: 'Llantas usadas', columns: ['Código', 'Marca', 'Modelo', 'Medida', 'Trilla (mm)', 'Estado general', 'Estado comercial', 'Compra (Bs)', 'Precio (Bs)'], rows, totals: ['', `${rows.length} unidades`, '', '', '', '', '', sum(rows, 7), sum(rows, 8)] };
    }
    case 'categoria': {
      const cats = ['Llanta nueva', 'Aro', 'Cámara', 'Ponchillo', 'Accesorio'];
      const rows: (string | number)[][] = cats.map((c) => { const ps = prods.filter((p) => p.category === c); return [c, ps.length, ps.reduce((a, p) => a + p.stock, 0), ps.reduce((a, p) => a + p.reserved, 0), round2(ps.reduce((a, p) => a + p.stock * p.cost, 0))]; });
      const u = d.usedTires.filter((t) => t.active && t.status === 'Disponible');
      rows.push(['Llanta usada', d.usedTires.filter((t) => t.active).length, u.length, d.usedTires.filter((t) => t.status === 'Reservada').length, round2(u.reduce((a, t) => a + t.purchasePrice, 0))]);
      return { title: 'Existencias por categoría', columns: ['Categoría', 'Productos', 'Disponible', 'Reservado', 'Valor al costo (Bs)'], rows, totals: ['TOTAL', sum(rows, 1), sum(rows, 2), sum(rows, 3), sum(rows, 4)] };
    }
    case 'compras': case 'importaciones': {
      const rows = d.purchases.filter((p) => p.status !== 'Anulada' && inRange(p.date, f) && (!f.supplierId || p.supplierId === f.supplierId) && (id === 'compras' || p.type === 'Importación')).map((p) => {
        const t = purchaseTotals(p); return id === 'compras' ? [p.number, fdate(p.date), sup(p.supplierId), p.type, p.status, t.total, p.paid, purchaseBalance(p)] : [p.number, fdate(p.date), sup(p.supplierId), p.country, t.sub, p.exchangeRate, t.extras, t.total];
      });
      return id === 'compras'
        ? { title: 'Compras', columns: ['N°', 'Fecha', 'Proveedor', 'Tipo', 'Estado', 'Total (Bs)', 'Pagado (Bs)', 'Saldo (Bs)'], rows, totals: ['', '', '', '', 'TOTAL', sum(rows, 5), sum(rows, 6), sum(rows, 7)] }
        : { title: 'Importaciones', columns: ['N°', 'Fecha', 'Proveedor', 'País', 'Subtotal (USD)', 'T/C', 'Gastos (Bs)', 'Costo total (Bs)'], rows, totals: ['', '', '', '', sum(rows, 4), '', sum(rows, 6), sum(rows, 7)] };
    }
    case 'ventas': {
      const rows = d.sales.filter((s) => s.status !== 'Anulada' && inRange(s.date, f) && (!f.customerId || s.customerId === f.customerId)).map((s) => [s.number, fdt(s.date), cust(s.customerId), s.type, s.status, s.total - s.returned, s.paid, saleBalance(s)]);
      return { title: 'Ventas', columns: ['N°', 'Fecha', 'Cliente', 'Tipo', 'Estado', 'Total (Bs)', 'Pagado (Bs)', 'Saldo (Bs)'], rows, totals: ['', '', '', '', 'TOTAL', sum(rows, 5), sum(rows, 6), sum(rows, 7)] };
    }
    case 'ventas-periodo': {
      const map: Record<string, { n: number; t: number }> = {};
      d.sales.filter((s) => s.status !== 'Anulada' && inRange(s.date, f)).forEach((s) => { const k = s.date.slice(0, 7); map[k] = map[k] || { n: 0, t: 0 }; map[k].n++; map[k].t += s.total - s.returned; });
      const rows = Object.entries(map).sort().map(([k, v]) => [k, v.n, round2(v.t), round2(v.t / v.n)]);
      return { title: 'Ventas por período', columns: ['Mes', 'N° ventas', 'Total (Bs)', 'Promedio (Bs)'], rows, totals: ['TOTAL', sum(rows, 1), sum(rows, 2), ''] };
    }
    case 'clientes': {
      const rows = d.customers.filter((c) => c.active).map((c) => { const ss = d.sales.filter((s) => s.customerId === c.id && s.status !== 'Anulada'); return [c.name, c.type, c.nit, c.city, c.phone, ss.length, round2(ss.reduce((a, s) => a + s.total - s.returned, 0)), round2(ss.reduce((a, s) => a + saleBalance(s), 0))]; });
      return { title: 'Clientes', columns: ['Cliente', 'Tipo', 'NIT/Doc.', 'Ciudad', 'Teléfono', 'Compras', 'Total comprado', 'Saldo'], rows, totals: ['TOTAL', '', '', '', '', sum(rows, 5), sum(rows, 6), sum(rows, 7)] };
    }
    case 'proveedores': {
      const rows = d.suppliers.filter((c) => c.active).map((c) => { const ps = d.purchases.filter((p) => p.supplierId === c.id && p.status !== 'Anulada'); return [c.name, c.type, c.country, c.city, c.contact, ps.length, round2(ps.reduce((a, p) => a + purchaseTotals(p).total, 0)), round2(ps.reduce((a, p) => a + purchaseBalance(p), 0))]; });
      return { title: 'Proveedores', columns: ['Proveedor', 'Tipo', 'País', 'Ciudad', 'Contacto', 'Compras', 'Total comprado', 'Saldo'], rows, totals: ['TOTAL', '', '', '', '', sum(rows, 5), sum(rows, 6), sum(rows, 7)] };
    }
    case 'cxc': {
      const rows = d.sales.filter((s) => s.status !== 'Anulada' && saleBalance(s) > 0 && (!f.customerId || s.customerId === f.customerId)).map((s) => [cust(s.customerId), s.number, fdate(s.date), fdate(s.dueDate), s.total - s.returned, s.paid, saleBalance(s)]);
      return { title: 'Cuentas por cobrar', columns: ['Cliente', 'Documento', 'Fecha', 'Vencimiento', 'Importe (Bs)', 'Pagado (Bs)', 'Saldo (Bs)'], rows, totals: ['TOTAL', '', '', '', sum(rows, 4), sum(rows, 5), sum(rows, 6)] };
    }
    case 'cxp': {
      const rows = d.purchases.filter((p) => p.status !== 'Anulada' && purchaseBalance(p) > 0 && (!f.supplierId || p.supplierId === f.supplierId)).map((p) => [sup(p.supplierId), p.number, fdate(p.date), fdate(p.dueDate), purchaseTotals(p).total, p.paid, purchaseBalance(p)]);
      return { title: 'Cuentas por pagar', columns: ['Proveedor', 'Documento', 'Fecha', 'Vencimiento', 'Importe (Bs)', 'Pagado (Bs)', 'Saldo (Bs)'], rows, totals: ['TOTAL', '', '', '', sum(rows, 4), sum(rows, 5), sum(rows, 6)] };
    }
    case 'movimientos': {
      const prod = d.products.find((p) => p.id === f.productId);
      const rows = d.movements.filter((x) => inRange(x.date, f) && (!prod || x.itemCode === prod.code)).map((x) => [fdt(x.date), x.type, x.itemCode, x.itemName, x.qty, x.reason, x.doc]);
      return { title: 'Movimientos de inventario', columns: ['Fecha', 'Tipo', 'Código', 'Producto', 'Cantidad', 'Motivo', 'Documento'], rows };
    }
    case 'mas-vendidos': {
      const map: Record<string, { q: number; t: number }> = {};
      d.sales.filter((s) => s.status !== 'Anulada' && inRange(s.date, f)).forEach((s) => s.items.forEach((i) => { const k = i.code + '|' + i.description; map[k] = map[k] || { q: 0, t: 0 }; map[k].q += i.qty - i.returned; map[k].t += i.price * (i.qty - i.returned); }));
      const rows = Object.entries(map).sort((a, b) => b[1].q - a[1].q).map(([k, v], i) => [i + 1, k.split('|')[0], k.split('|')[1], v.q, round2(v.t)]);
      return { title: 'Productos más vendidos', columns: ['#', 'Código', 'Producto', 'Unidades', 'Ingreso (Bs)'], rows, totals: ['', '', 'TOTAL', sum(rows, 3), sum(rows, 4)] };
    }
    case 'rentabilidad': {
      const rows = d.sales.filter((s) => s.status !== 'Anulada' && inRange(s.date, f)).map((s) => { const inc = s.total - s.returned; const cost = s.items.reduce((a, i) => a + i.cost * (i.qty - i.returned), 0); return [s.number, fdate(s.date), cust(s.customerId), round2(inc), round2(cost), round2(inc - cost), inc ? Math.round(((inc - cost) / inc) * 100) + '%' : '—']; });
      return { title: 'Rentabilidad por venta', columns: ['Venta', 'Fecha', 'Cliente', 'Ingreso (Bs)', 'Costo (Bs)', 'Utilidad (Bs)', 'Margen'], rows, totals: ['', '', 'TOTAL', sum(rows, 3), sum(rows, 4), sum(rows, 5), ''] };
    }
    case 'gastos': {
      const rows = d.expenses.filter((e) => e.active && inRange(e.date, f)).map((e) => [fdate(e.date), e.concept, e.category, e.doc, e.amount]);
      return { title: 'Gastos', columns: ['Fecha', 'Concepto', 'Categoría', 'Documento', 'Importe (Bs)'], rows, totals: ['', '', '', 'TOTAL', sum(rows, 4)] };
    }
    default: {
      const rows = d.cashMovements.filter((x) => inRange(x.date, f)).map((x) => [fdt(x.date), x.type, x.concept, x.source, x.type === 'Ingreso' ? x.amount : 0, x.type === 'Egreso' ? x.amount : 0]);
      return { title: 'Caja', columns: ['Fecha', 'Tipo', 'Concepto', 'Origen', 'Ingreso (Bs)', 'Egreso (Bs)'], rows, totals: ['', '', '', 'TOTAL', sum(rows, 4), sum(rows, 5)] };
    }
  }
}
@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}
  defs(user?: AuthUser) { return REPORTS.filter((r) => canViewReport(r.id, user)); }
  async run(id: string, f: ReportFilters, user?: AuthUser): Promise<ReportResult> {
    if (!REPORTS.some((x) => x.id === id)) throw new NotFoundException('Reporte no encontrado');
    if (!canViewReport(id, user)) throw new ForbiddenException('No tiene permisos suficientes para consultar este reporte');
    return buildReport(id, await loadSnapshot(this.prisma), f);
  }
}
