type Purchase = any;
type PLike = { items: { qty: number; unitCost: number; discount: number }[]; extras: Record<string, number>; currency: string; exchangeRate: number };
import { round2 } from './fmt';

export const extrasTotal = (p: { extras: Record<string, number> }) => Object.values(p.extras).reduce((a, b) => a + (Number(b) || 0), 0);
export const lineNetCur = (i: { qty: number; unitCost: number; discount: number }) => i.qty * i.unitCost - i.discount;
export function purchaseTotals(p: PLike) {
  const rate = p.currency === 'USD' ? p.exchangeRate || 1 : 1;
  const sub = p.items.reduce((a, i) => a + lineNetCur(i), 0);
  const subBs = round2(sub * rate);
  const extras = extrasTotal(p);
  return { rate, sub: round2(sub), subBs, extras, total: round2(subBs + extras) };
}
/** Costo unitario de adquisición puesto en almacén (Bs): costo + parte proporcional de gastos adicionales */
export function landedUnit(p: PLike, it: { qty: number; unitCost: number; discount: number }) {
  const t = purchaseTotals(p);
  const lineBs = lineNetCur(it) * t.rate;
  const share = t.subBs > 0 ? lineBs / t.subBs : 0;
  return it.qty > 0 ? (lineBs + t.extras * share) / it.qty : 0;
}
export const saleLineNet = (i: { qty: number; price: number; discount: number }) => i.qty * i.price - i.discount;
export const saleBalance = (s: { total: number; paid: number; returned: number }) => round2(s.total - s.returned - s.paid);
export const purchaseBalance = (p: Purchase) => round2(purchaseTotals(p).total - p.paid);
