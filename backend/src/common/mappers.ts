/** Convierte filas de Prisma a la forma de datos que consume el frontend (mismas interfaces TypeScript). */
import { fmtD, fmtDT, n } from './util';

export const locLabel = (l: any) => (l ? `${l.sector.code}-${l.code}` : '');
export const locPath = (l: any) => (l ? `${l.sector.warehouse?.name ?? ''} › Sector ${l.sector.code} › ${l.code}${l.row ? ` (fila ${l.row}${l.position ? ', pos. ' + l.position : ''})` : ''}` : '');

export const PRODUCT_INC = { category: true, brand: true, lots: { orderBy: { date: 'desc' as const }, take: 1 }, stock: { include: { warehouse: true, location: { include: { sector: { include: { warehouse: true } } } } } } };
export function toProduct(p: any) {
  const levels: any[] = p.stock || [];
  const stock = levels.reduce((a, l) => a + l.available, 0); const reserved = levels.reduce((a, l) => a + l.reserved, 0);
  const best = [...levels].sort((a, b) => b.available - a.available)[0];
  return {
    id: p.id, code: p.code, name: p.name, category: p.category.name, brand: p.brand.name, model: p.model, size: p.size, description: p.description,
    productType: p.category.name === 'Llanta nueva' ? 'Lote' : 'Cantidad', cost: n(p.cost), price: n(p.price), stock, reserved, minStock: p.minStock, active: p.active, published: p.published,
    photos: p.photos || [], construction: p.construction ?? undefined, application: p.application ?? undefined, loadIndex: p.loadIndex ?? undefined, speedIndex: p.speedIndex ?? undefined,
    supplierId: p.supplierId ?? undefined, lot: p.lots?.[0]?.code, location: best ? locLabel(best.location) : '', warehouseId: best?.warehouseId ?? '', 
    stockByLocation: levels.map((l) => ({ warehouseId: l.warehouseId, warehouse: l.warehouse.name, locationId: l.locationId, location: locLabel(l.location), available: l.available, reserved: l.reserved })),
  };
}
export const TIRE_INC = { location: { include: { sector: { include: { warehouse: true } } } } };
export function toTire(t: any) {
  return {
    id: t.id, code: t.code, brand: t.brand, model: t.model, size: t.size, construction: t.construction, application: t.application, treadMm: t.treadMm, overall: t.overall, treadCondition: t.treadCondition,
    sidewallLeft: t.sidewallLeft, sidewallRight: t.sidewallRight, beads: t.beads, cuts: t.cuts, cracks: t.cracks, irregularWear: t.irregularWear, deformations: t.deformations, repairs: t.repairs, notes: t.notes,
    photos: t.photos || [], purchasePrice: n(t.purchasePrice), price: n(t.price), supplierId: t.supplierId ?? undefined, purchaseId: t.purchaseId ?? undefined, origin: t.origin, acquiredAt: fmtD(t.acquiredAt),
    location: locLabel(t.location), locationId: t.locationId, warehouseId: t.warehouseId, warehouse: t.location?.sector?.warehouse?.name ?? '', status: t.status, published: t.published, active: t.active,
    reservationId: t.reservationId ?? undefined, saleId: t.saleId ?? undefined,
  };
}
export const toCustomer = (c: any) => ({ id: c.id, name: c.name, type: c.type, nit: c.nit, phone: c.phone, whatsapp: c.whatsapp, email: c.email, address: c.address, city: c.city, notes: c.notes, active: c.active });
export const toSupplier = (c: any) => ({ id: c.id, name: c.name, nit: c.nit, contact: c.contact, phone: c.phone, whatsapp: c.whatsapp, email: c.email, country: c.country, city: c.city, address: c.address, type: c.type, notes: c.notes, active: c.active });
export const WAREHOUSE_INC = { sectors: { orderBy: { code: 'asc' as const }, include: { locations: { orderBy: { code: 'asc' as const } } } } };
export function toWarehouse(w: any) {
  return {
    id: w.id, code: w.code, name: w.name, address: w.address, description: w.description, notes: w.notes, active: w.active,
    sectors: (w.sectors || []).map((s: any) => ({ id: s.id, code: s.code, name: s.name, notes: s.notes, active: s.active, locations: (s.locations || []).map((l: any) => ({ id: l.id, code: l.code, row: l.row, position: l.position, description: l.description, active: l.active, label: `${s.code}-${l.code}` })) })),
  };
}
export const PURCHASE_INC = { items: { orderBy: { position: 'asc' as const } }, receptions: { orderBy: { date: 'asc' as const } } };
export function toPurchase(p: any) {
  return {
    id: p.id, number: p.number, supplierId: p.supplierId, date: fmtDT(p.date), dueDate: fmtD(p.dueDate), type: p.type, currency: p.currency, exchangeRate: n(p.exchangeRate), docNumber: p.docNumber, warehouseId: p.warehouseId,
    notes: p.notes, country: p.country, status: p.status, extras: p.extras, paid: n(p.paid),
    items: (p.items || []).map((i: any) => ({ id: i.id, kind: i.kind, productId: i.productId ?? undefined, description: i.description, qty: i.qty, unitCost: n(i.unitCost), discount: n(i.discount), received: i.received, damaged: i.damaged, tire: i.tire ?? undefined, usedTireId: i.usedTireId ?? undefined })),
    receptions: (p.receptions || []).map((r: any) => ({ date: fmtDT(r.date), note: r.note, lines: r.lines })),
  };
}
export const SALE_INC = { items: { orderBy: { position: 'asc' as const } } };
export function toSale(s: any) {
  return {
    id: s.id, number: s.number, date: fmtDT(s.date), dueDate: fmtD(s.dueDate), customerId: s.customerId, type: s.type, warehouseId: s.warehouseId, payMethod: s.payMethod, discount: n(s.discount), notes: s.notes, status: s.status,
    total: n(s.total), paid: n(s.paid), returned: n(s.returned), reservationId: s.reservationId ?? undefined, quotationId: s.quotationId ?? undefined,
    items: (s.items || []).map((i: any) => ({ id: i.id, kind: i.kind, refId: i.kind === 'unit' ? i.usedTireId : i.productId, code: i.code, description: i.description, qty: i.qty, suggested: n(i.suggested), price: n(i.price), discount: n(i.discount), cost: n(i.cost), returned: i.returned })),
  };
}
export const PAYMENT_INC = { receipt: true };
export const toPayment = (p: any) => ({
  id: p.id, date: fmtDT(p.date), kind: p.kind, refType: p.saleId ? 'sale' : p.purchaseId ? 'purchase' : 'reservation', refId: p.saleId || p.purchaseId || p.reservationId || '', refNumber: p.refNumber, partyId: p.partyId,
  amount: n(p.amount), method: p.method, notes: p.notes, voided: p.voided, receiptId: p.receipt?.id, receiptNumber: p.receipt?.number,
});
export const toReceipt = (r: any) => ({
  id: r.id, number: r.number, paymentId: r.paymentId, date: fmtDT(r.date), kind: r.kind, partyName: r.partyName, partyDoc: r.partyDoc, concept: r.concept, refType: r.refType, refNumber: r.refNumber,
  saleId: r.saleId ?? undefined, purchaseId: r.purchaseId ?? undefined, amount: n(r.amount), method: r.method, balanceBefore: n(r.balanceBefore), balanceAfter: n(r.balanceAfter), notes: r.notes, issuedBy: r.issuedBy,
});
export const toReturn = (r: any) => ({ id: r.id, number: r.number, date: fmtDT(r.date), saleId: r.saleId, saleNumber: r.sale?.number ?? '', itemId: r.saleItemId, description: r.description, qty: r.qty, amount: n(r.amount), reason: r.reason, notes: r.notes, resolution: r.resolution });
export const toWarranty = (w: any) => ({ id: w.id, saleId: w.saleId, saleNumber: w.sale?.number ?? '', customerId: w.customerId, description: w.description, code: w.code, startsAt: fmtD(w.startsAt), expires: fmtD(w.expires), status: w.status });
export const toReservation = (r: any) => ({ id: r.id, number: r.number, customerId: r.customerId, kind: r.kind, refId: r.kind === 'unit' ? r.usedTireId : r.productId, description: r.description, qty: r.qty, date: fmtDT(r.date), due: fmtD(r.due), deposit: n(r.deposit), notes: r.notes, status: r.status, saleId: r.saleId ?? undefined, warehouseId: r.warehouseId });
export const toExpense = (e: any) => ({ id: e.id, concept: e.concept, category: e.category, date: fmtD(e.date), amount: n(e.amount), doc: e.doc, notes: e.notes, active: e.active });
export const toMovement = (m: any) => ({ id: m.id, date: fmtDT(m.date), type: m.type, itemCode: m.itemCode, itemName: m.itemName, qty: m.qty, reason: m.reason, doc: m.doc, user: m.user, warehouseId: m.warehouseId ?? undefined });
export const toCashMovement = (m: any, session = 0) => ({ id: m.id, date: fmtDT(m.date), type: m.type, concept: m.concept, amount: n(m.amount), source: m.source, session: m.session?.number ?? session });
export const toInquiry = (q: any) => ({ id: q.id, date: fmtDT(q.date), name: q.name, phone: q.phone, productId: q.productId ?? undefined, productName: q.productName, message: q.message, status: q.status });
export const QUOTATION_INC = { items: { orderBy: { position: 'asc' as const } }, customer: true };
export const toQuotation = (q: any) => ({
  id: q.id, number: q.number, date: fmtDT(q.date), validUntil: fmtD(q.validUntil), customerId: q.customerId ?? undefined, customerName: q.customerName, customerNit: q.customerNit, customerPhone: q.customerPhone, customerEmail: q.customerEmail,
  status: q.status, discount: n(q.discount), total: n(q.total), notes: q.notes, conditions: q.conditions, saleId: q.saleId ?? undefined,
  items: (q.items || []).map((i: any) => ({ id: i.id, kind: i.kind, refId: i.kind === 'unit' ? i.usedTireId : i.productId, code: i.code, description: i.description, qty: i.qty, price: n(i.price), discount: n(i.discount) })),
});
