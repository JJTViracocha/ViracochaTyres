/** Carga las colecciones en la misma forma que usaba el frontend; la usan reportes, dashboard, búsqueda y catálogo público. */
import { PrismaService } from '../prisma/prisma.service';
import * as M from './mappers';
import { fmtDT, n } from './util';

export async function loadSnapshot(prisma: PrismaService) {
  const [products, tires, customers, suppliers, warehouses, purchases, sales, payments, reservations, quotations, expenses, movements, inquiries, returns, warranties, sessions, cashMovements] = await Promise.all([
    prisma.product.findMany({ include: M.PRODUCT_INC, orderBy: { code: 'asc' } }),
    prisma.usedTire.findMany({ include: M.TIRE_INC, orderBy: { code: 'asc' } }),
    prisma.customer.findMany({ orderBy: { name: 'asc' } }), prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.warehouse.findMany({ include: M.WAREHOUSE_INC, orderBy: { code: 'asc' } }),
    prisma.purchase.findMany({ include: M.PURCHASE_INC, orderBy: { date: 'desc' } }), prisma.sale.findMany({ include: M.SALE_INC, orderBy: { date: 'desc' } }),
    prisma.payment.findMany({ include: M.PAYMENT_INC, orderBy: { date: 'desc' } }), prisma.reservation.findMany({ orderBy: { date: 'desc' } }),
    prisma.quotation.findMany({ include: M.QUOTATION_INC, orderBy: { date: 'desc' } }),
    prisma.expense.findMany({ orderBy: { date: 'desc' } }), prisma.inventoryMovement.findMany({ orderBy: { date: 'desc' } }),
    prisma.inquiry.findMany({ orderBy: { date: 'desc' } }), prisma.saleReturn.findMany({ include: { sale: true }, orderBy: { date: 'desc' } }),
    prisma.warranty.findMany({ include: { sale: true }, orderBy: { startsAt: 'desc' } }),
    prisma.cashSession.findMany({ orderBy: { number: 'asc' } }), prisma.cashMovement.findMany({ include: { session: true }, orderBy: { date: 'desc' } }),
  ]);
  const cur = sessions[sessions.length - 1];
  return {
    products: products.map(M.toProduct), usedTires: tires.map(M.toTire), customers: customers.map(M.toCustomer), suppliers: suppliers.map(M.toSupplier), warehouses: warehouses.map(M.toWarehouse),
    purchases: purchases.map(M.toPurchase), sales: sales.map(M.toSale), payments: payments.map(M.toPayment), reservations: reservations.map(M.toReservation),
    quotations: quotations.map(M.toQuotation), expenses: expenses.map(M.toExpense),
    movements: movements.map(M.toMovement), inquiries: inquiries.map(M.toInquiry), returns: returns.map(M.toReturn), warranties: warranties.map(M.toWarranty),
    cashMovements: cashMovements.map((m) => M.toCashMovement(m)),
    cash: { open: cur?.isOpen ?? false, opening: n(cur?.opening), openedAt: fmtDT(cur?.openedAt), session: cur?.number ?? 1,
      history: sessions.filter((s) => s.closedAt).reverse().map((s) => ({ session: s.number, openedAt: fmtDT(s.openedAt), closedAt: fmtDT(s.closedAt), opening: n(s.opening), closing: n(s.closing) })) },
  };
}
export type Snapshot = Awaited<ReturnType<typeof loadSnapshot>>;
