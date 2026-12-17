import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { loadSnapshot } from '../../common/snapshot';
import { purchaseBalance, purchaseTotals, saleBalance } from '../../common/calc';
import { lastMonths, monthKey, monthLabel, round2, today } from '../../common/fmt';
import type { AuthUser } from '../auth/auth.types';

const can = (user: AuthUser | undefined, perm: string) =>
  !user || user.roles.includes('SUPERADMIN') || user.permissions.includes(perm);

export function dashboardStats(d: any, user?: AuthUser) {
  const t = today(); const mk = t.slice(0, 7);
  const canSales = can(user, 'sales.read');
  const canPurchases = can(user, 'purchases.read');
  const canFinance = can(user, 'finance.read');
  const canInventory = can(user, 'inventory.read') || can(user, 'products.read');

  const sales = d.sales.filter((s: any) => s.status !== 'Anulada');
  const netSale = (s: any) => s.total - s.returned;
  const month = sales.filter((s: any) => monthKey(s.date) === mk);
  const cogs = (list: any[]) => list.reduce((a, s) => a + s.items.reduce((b: number, i: any) => b + i.cost * (i.qty - i.returned), 0), 0);
  const purchases = d.purchases.filter((p: any) => p.status !== 'Anulada');
  const activeProducts = d.products.filter((p: any) => p.active);
  const newTires = activeProducts.filter((p: any) => p.category === 'Llanta nueva');
  const usedAvail = d.usedTires.filter((x: any) => x.active && x.status === 'Disponible');
  const cash = canFinance ? (d.cashMovements || []).filter((m:any)=>monthKey(m.date) === mk) : [];
  const cashTotal = (type:string) => round2(cash.reduce((a:number,m:any)=>a+(m.type===type ? m.amount : 0),0));
  const expenses = d.expenses.filter((e: any) => e.active);
  const months = lastMonths(6);
  const sumBy = (list: any[], f: (x: any) => number, k: (x: any) => string) => months.map((m) => round2(list.filter((x) => monthKey(k(x)) === m).reduce((a, x) => a + f(x), 0)));
  const sv = canSales ? sumBy(sales, netSale, (s) => s.date) : months.map(() => 0);
  const pv = canPurchases ? sumBy(purchases, (p) => purchaseTotals(p).total, (p) => p.date) : months.map(() => 0);
  const ev = canFinance ? sumBy(expenses, (e) => e.amount, (e) => e.date) : months.map(() => 0);
  const byCat: Record<string, number> = {};
  if (canSales) {
    sales.forEach((s: any) => s.items.forEach((i: any) => { const p = d.products.find((x: any) => x.id === i.refId); const c = i.kind === 'unit' ? 'Llantas usadas' : p?.category || 'Otros'; byCat[c] = (byCat[c] || 0) + i.price * (i.qty - i.returned) - i.discount; }));
  }
  const top: Record<string, number> = {};
  if (canSales || canInventory) {
    sales.forEach((s: any) => s.items.forEach((i: any) => { const k = i.kind === 'unit' ? 'Llantas usadas' : i.description; top[k] = (top[k] || 0) + (i.qty - i.returned); }));
  }
  const dist: Record<string, number> = { 'Llantas usadas': usedAvail.length };
  activeProducts.forEach((p: any) => { const c = p.category === 'Llanta nueva' ? 'Llantas nuevas' : p.category + 's'; dist[c] = (dist[c] || 0) + p.stock; });
  const low = activeProducts.filter((p: any) => p.stock > 0 && p.stock <= p.minStock);

  const activityItems: { date: string; text: string }[] = [];
  if (canInventory) activityItems.push(...d.movements.slice(0, 6).map((m: any) => ({ date: m.date, text: `${m.type} · ${m.itemName} (${m.qty}) — ${m.reason}` })));
  if (can(user, 'inquiries.read')) activityItems.push(...d.inquiries.slice(0, 3).map((q: any) => ({ date: q.date, text: `Consulta web de ${q.name}: ${q.productName}` })));
  if (can(user, 'payments.read')) activityItems.push(...d.payments.slice(0, 3).map((p: any) => ({ date: p.date, text: `${p.kind} ${p.refNumber}: Bs ${p.amount.toFixed(2)}` })));

  return {
    cashInMonth: cashTotal('Ingreso'),
    cashOutMonth: cashTotal('Egreso'),
    hasSalesMonth: canSales && month.length > 0,
    salesToday: canSales ? round2(sales.filter((s: any) => s.date.slice(0, 10) === t).reduce((a: number, s: any) => a + netSale(s), 0)) : 0,
    salesMonth: canSales ? round2(month.reduce((a: number, s: any) => a + netSale(s), 0)) : 0,
    purchasesMonth: canPurchases ? round2(purchases.filter((p: any) => monthKey(p.date) === mk).reduce((a: number, p: any) => a + purchaseTotals(p).total, 0)) : 0,
    productsAvailable: canInventory ? activeProducts.reduce((a: number, p: any) => a + p.stock, 0) + usedAvail.length : 0,
    newAvailable: canInventory ? newTires.reduce((a: number, p: any) => a + p.stock, 0) : 0,
    usedAvailable: canInventory ? usedAvail.length : 0,
    activeReservations: can(user, 'reservations.read') ? d.reservations.filter((r: any) => r.status === 'Pendiente' || r.status === 'Confirmada').length : 0,
    pendingReservations: can(user, 'reservations.read') ? d.reservations.filter((r: any) => r.status === 'Pendiente').length : 0,
    pendingQuotations: can(user, 'quotations.read') ? (d.quotations || []).filter((q: any) => q.status === 'Pendiente' || q.status === 'Aprobada').length : 0,
    lowStock: canInventory ? low.length : 0,
    outOfStock: canInventory ? activeProducts.filter((p: any) => p.stock === 0).length : 0,
    receivable: canSales || canFinance ? round2(sales.reduce((a: number, s: any) => a + saleBalance(s), 0)) : 0,
    payable: canPurchases || canFinance ? round2(purchases.reduce((a: number, p: any) => a + purchaseBalance(p), 0)) : 0,
    expensesMonth: canFinance ? round2(expenses.filter((e: any) => monthKey(e.date) === mk).reduce((a: number, e: any) => a + e.amount, 0)) : 0,
    grossProfit: canFinance && canSales && month.length && month.every((s:any)=>s.items.length && s.items.every((i:any)=>i.cost>0)) ? round2(month.reduce((a: number, s: any) => a + netSale(s), 0) - cogs(month)) : null,
    monthly: months.map((m, i) => ({
      mes: monthLabel(m),
      Ventas: sv[i],
      Compras: pv[i],
      Gastos: ev[i],
      Utilidad: canFinance ? round2(sv[i] - pv[i] - ev[i]) : 0,
    })),
    byCategory: Object.entries(byCat).map(([name, value]) => ({ name, value: round2(value) })),
    topProducts: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name: name.length > 26 ? name.slice(0, 25) + '…' : name, value })),
    distribution: canInventory ? Object.entries(dist).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })) : [],
    lastSales: canSales ? d.sales.slice(0, 6).map((s: any) => ({ ...s, items: s.items.map(({ cost: _c, ...rest }: any) => rest), customer: d.customers.find((c: any) => c.id === s.customerId)?.name || '' })) : [],
    lastPurchases: canPurchases ? d.purchases.slice(0, 5).map((p: any) => ({ ...p, supplier: d.suppliers.find((c: any) => c.id === p.supplierId)?.name || '', total: purchaseTotals(p).total })) : [],
    lowProducts: canInventory ? [...low, ...activeProducts.filter((p: any) => p.stock === 0)].slice(0, 8).map(({ id, name, code, stock, minStock }) => ({ id, name, code, stock, minStock })) : [],
    activity: activityItems.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
  };
}

export function dashboardNotifications(d: any, user?: AuthUser) {
  const t = today();
  const list: { text: string; to: string }[] = [];
  if (can(user, 'inventory.read')) {
    const low = d.products.filter((p: any) => p.active && p.stock <= p.minStock).length;
    if (low) list.push({ text: `${low} producto(s) con stock bajo o agotado`, to: '/admin/inventario' });
  }
  if (can(user, 'inquiries.read')) {
    const nq = d.inquiries.filter((q: any) => q.status === 'Nueva').length;
    if (nq) list.push({ text: `${nq} consulta(s) web sin atender`, to: '/admin/consultas' });
  }
  if (can(user, 'finance.read') || can(user, 'sales.read')) {
    const od = d.sales.filter((s: any) => s.status === 'Pendiente' && s.dueDate < t).length;
    if (od) list.push({ text: `${od} venta(s) con cobro vencido`, to: can(user, 'finance.read') ? '/admin/finanzas' : '/admin/ventas' });
  }
  if (can(user, 'reservations.read')) {
    const rs = d.reservations.filter((r: any) => ['Pendiente', 'Confirmada'].includes(r.status) && r.due <= t.slice(0, 8) + '31' && r.due >= t).length;
    if (rs) list.push({ text: `${rs} reserva(s) activas por vencer`, to: '/admin/reservas' });
  }
  return list;
}

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}
  async stats(user?: AuthUser) { return dashboardStats(await loadSnapshot(this.prisma), user); }
  async notifications(user?: AuthUser) { return dashboardNotifications(await loadSnapshot(this.prisma), user); }
  async search(q: string, user?: AuthUser) {
    const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const s = norm((q || '').trim()); if (s.length < 2) return [];
    const d: any = await loadSnapshot(this.prisma); const out: { label: string; sub: string; to: string }[] = [];
    if (can(user, 'products.read')) d.products.filter((p: any) => norm(p.code + p.name).includes(s)).slice(0, 4).forEach((p: any) => out.push({ label: p.name, sub: `Producto ${p.code}`, to: '/admin/productos' }));
    if (can(user, 'used_tires.read')) d.usedTires.filter((t: any) => norm(t.code + t.brand + t.model + t.size).includes(s)).slice(0, 4).forEach((t: any) => out.push({ label: `${t.code} · ${t.brand} ${t.size}`, sub: 'Llanta usada', to: '/admin/llantas-usadas' }));
    if (can(user, 'customers.read')) d.customers.filter((c: any) => norm(c.name).includes(s)).slice(0, 3).forEach((c: any) => out.push({ label: c.name, sub: 'Cliente', to: '/admin/clientes' }));
    if (can(user, 'sales.read')) d.sales.filter((x: any) => norm(x.number).includes(s)).slice(0, 3).forEach((x: any) => out.push({ label: x.number, sub: 'Venta', to: '/admin/ventas' }));
    return out;
  }
}
