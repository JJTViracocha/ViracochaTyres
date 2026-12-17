import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Tx } from '../prisma/prisma.service';
import { n, nextNumber, pad, r2 } from './util';

export async function defaultLocation(tx: Tx, warehouseId: string): Promise<string> {
  const loc = await tx.location.findFirst({ where: { active: true, sector: { warehouseId, active: true } }, orderBy: [{ sector: { code: 'asc' } }, { code: 'asc' }] });
  if (!loc) throw new BadRequestException('El depósito no tiene ubicaciones activas');
  return loc.id;
}
export async function resolveLocation(tx: Tx, warehouseId: string, locationId?: string | null): Promise<string> {
  if (!locationId) return defaultLocation(tx, warehouseId);
  const loc = await tx.location.findUnique({ where: { id: locationId }, include: { sector: true } });
  if (!loc || !loc.active || !loc.sector.active) throw new BadRequestException('Ubicación no válida');
  if (loc.sector.warehouseId !== warehouseId) throw new BadRequestException('La ubicación no pertenece al depósito seleccionado');
  return loc.id;
}
export async function addStock(tx: Tx, productId: string, warehouseId: string, locationId: string, qty: number) {
  await tx.stockLevel.upsert({
    where: { productId_locationId: { productId, locationId } },
    create: { productId, warehouseId, locationId, available: qty, reserved: 0 },
    update: { available: { increment: qty } },
  });
}
/** Descuenta stock disponible del depósito (de las ubicaciones con más existencias). Devuelve las ubicaciones usadas. */
export async function takeStock(tx: Tx, productId: string, warehouseId: string, qty: number, label = '', locationId?: string): Promise<{ locationId: string; qty: number }[]> {
  const levels = await tx.stockLevel.findMany({ where: { productId, warehouseId, ...(locationId ? { locationId } : {}), available: { gt: 0 } }, orderBy: { available: 'desc' } });
  const total = levels.reduce((a, l) => a + l.available, 0);
  if (total < qty) throw new BadRequestException(`Stock insuficiente${label ? ` de "${label}"` : ''} en el depósito: disponible ${total}, solicitado ${qty}`);
  let left = qty; const out: { locationId: string; qty: number }[] = [];
  for (const l of levels) {
    if (left <= 0) break; const take = Math.min(l.available, left);
    const res = await tx.stockLevel.updateMany({ where: { id: l.id, available: { gte: take } }, data: { available: { decrement: take } } });
    if (res.count !== 1) throw new BadRequestException('El stock cambió durante la operación; intente nuevamente');
    out.push({ locationId: l.locationId, qty: take }); left -= take;
  }
  return out;
}
/** Mueve disponible → reservado */
export async function reserveStock(tx: Tx, productId: string, warehouseId: string, qty: number, label = '') {
  const alloc = await takeStock(tx, productId, warehouseId, qty, label);
  for (const a of alloc) await tx.stockLevel.update({ where: { productId_locationId: { productId, locationId: a.locationId } }, data: { reserved: { increment: a.qty } } });
}
/** Mueve reservado → disponible */
export async function releaseReserved(tx: Tx, productId: string, warehouseId: string, qty: number) {
  const levels = await tx.stockLevel.findMany({ where: { productId, warehouseId, reserved: { gt: 0 } }, orderBy: { reserved: 'desc' } });
  let left = qty;
  for (const l of levels) {
    if (left <= 0) break; const k = Math.min(l.reserved, left);
    if (!(await tx.stockLevel.updateMany({ where: { id: l.id, reserved: { gte: k } }, data: { reserved: { decrement: k }, available: { increment: k } } })).count)
      throw new BadRequestException('El stock reservado cambió, vuelva a intentar');
    left -= k;
  }
  if (left > 0) throw new BadRequestException('Inconsistencia: no hay suficiente stock reservado para liberar');
}
export async function logMovement(tx: Tx, m: { type: 'Entrada' | 'Salida' | 'Ajuste' | 'Transferencia'; productId?: string | null; usedTireId?: string | null; itemCode: string; itemName: string; qty: number; reason: string; doc?: string; date?: Date; warehouseId?: string | null; locationId?: string | null; user?: string }) {
  await tx.inventoryMovement.create({ data: { date: m.date || new Date(), type: m.type, productId: m.productId || null, usedTireId: m.usedTireId || null, itemCode: m.itemCode, itemName: m.itemName, qty: m.qty, reason: m.reason, doc: m.doc || '', warehouseId: m.warehouseId || null, locationId: m.locationId || null, ...(m.user ? { user: m.user } : {}) } });
}
export async function currentSession(tx: Tx) {
  // El cierre y los movimientos comparten el bloqueo hasta terminar la transacción.
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(782014)`;
  let s = await tx.cashSession.findFirst({ orderBy: { number: 'desc' } });
  if (!s) s = await tx.cashSession.create({ data: { number: 1, opening: 0, isOpen: true } });
  return s;
}
export async function cashMove(tx: Tx, m: { type: 'Ingreso' | 'Egreso'; concept: string; amount: number; source: string; date?: Date; paymentId?: string; expenseId?: string }) {
  if (!(m.amount > 0)) return;
  const s = await currentSession(tx);
  if (!s.isOpen) throw new BadRequestException('Abra la caja antes de registrar movimientos');
  await tx.cashMovement.create({ data: { sessionId: s.id, date: m.date || new Date(), type: m.type, concept: m.concept, amount: r2(m.amount), source: m.source, paymentId: m.paymentId, expenseId: m.expenseId } });
}
export async function cashBalance(tx: Tx) {
  const s = await currentSession(tx);
  const mv = await tx.cashMovement.findMany({ where: { sessionId: s.id } });
  const income = r2(mv.filter((x) => x.type === 'Ingreso').reduce((a, x) => a + n(x.amount), 0));
  const expense = r2(mv.filter((x) => x.type === 'Egreso').reduce((a, x) => a + n(x.amount), 0));
  return { session: s, income, expense, balance: r2(n(s.opening) + income - expense) };
}
export const NF = NotFoundException;
void nextNumber; void pad;

/** Ubicación donde reingresar mercadería: la que ya tiene existencias del producto en el depósito, o la ubicación por defecto. */
export async function restockLocation(tx: Tx, productId: string, warehouseId: string): Promise<string> {
  const lv = await tx.stockLevel.findFirst({ where: { productId, warehouseId }, orderBy: { available: 'desc' } });
  return lv ? lv.locationId : defaultLocation(tx, warehouseId);
}
