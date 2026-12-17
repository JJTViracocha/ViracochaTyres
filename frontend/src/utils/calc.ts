import type { Purchase, PurchaseItem, Sale, SaleItem } from '../types';
type PLike = { items: Pick<PurchaseItem, 'qty' | 'unitCost' | 'discount'>[]; extras: Purchase['extras']; currency: Purchase['currency']; exchangeRate: number };
import { round2 } from './format';

export const extrasTotal = (p: Pick<Purchase, 'extras'>) => Object.values(p.extras).reduce((a, b) => a + (Number(b) || 0), 0);
export const lineNetCur = (i: Pick<PurchaseItem, 'qty' | 'unitCost' | 'discount'>) => i.qty * i.unitCost - i.discount;
export function purchaseTotals(p: PLike) {
  const rate = p.currency === 'USD' ? p.exchangeRate || 1 : 1;
  const sub = p.items.reduce((a, i) => a + lineNetCur(i), 0);
  const subBs = round2(sub * rate);
  const extras = extrasTotal(p);
  return { rate, sub: round2(sub), subBs, extras, total: round2(subBs + extras) };
}
/** Costo unitario de adquisición puesto en almacén (Bs): costo + parte proporcional de gastos adicionales */
export function landedUnit(p: PLike, it: Pick<PurchaseItem, 'qty' | 'unitCost' | 'discount'>) {
  const t = purchaseTotals(p);
  const lineBs = lineNetCur(it) * t.rate;
  const share = t.subBs > 0 ? lineBs / t.subBs : 0;
  return it.qty > 0 ? (lineBs + t.extras * share) / it.qty : 0;
}
export const saleLineNet = (i: Pick<SaleItem, 'qty' | 'price' | 'discount'>) => i.qty * i.price - i.discount;
export const saleBalance = (s: Pick<Sale, 'total' | 'paid' | 'returned'>) => round2(s.total - s.returned - s.paid);
export const purchaseBalance = (p: Purchase) => round2(purchaseTotals(p).total - p.paid);
