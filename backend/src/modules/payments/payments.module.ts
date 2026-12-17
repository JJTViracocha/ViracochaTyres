import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { PAYMENT_INC, toPayment, toReceipt } from '../../common/mappers';
import { cashMove } from '../../common/stock';
import { n, nextNumber, pad, r2 } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class PaymentDto {
  @IsIn(['sale', 'purchase']) refType: 'sale' | 'purchase';
  @IsString() refId: string;
  @IsNumber() @Min(0.01) amount: number;
  @IsOptional() @IsString() method?: string;
  @IsOptional() @IsString() notes?: string;
}
export interface RegisterOpts { refType: 'sale' | 'purchase'; refId: string; amount: number; method?: string; notes?: string; date?: Date; noCash?: boolean; issuedBy?: string }

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private async issueReceipt(tx: Tx, p: { id: string; date: Date; kind: string; amount: number; method: string; notes: string }, c: { partyName: string; partyDoc: string; concept: string; refType: string; refNumber: string; saleId?: string | null; purchaseId?: string | null; before: number; after: number; issuedBy?: string }) {
    const num = await nextNumber(tx, 'receipt');
    return tx.receipt.create({
      data: {
        number: 'REC-' + pad(num, 6), paymentId: p.id, date: p.date, kind: p.kind, partyName: c.partyName, partyDoc: c.partyDoc,
        concept: c.concept, refType: c.refType, refNumber: c.refNumber, saleId: c.saleId || null, purchaseId: c.purchaseId || null,
        amount: p.amount, method: p.method, balanceBefore: c.before, balanceAfter: c.after, notes: p.notes,
        ...(c.issuedBy ? { issuedBy: c.issuedBy } : {}),
      },
    });
  }

  /** Registra un pago/cobro sobre una venta o compra, actualiza el saldo, la caja (una sola vez) y emite el recibo. Debe llamarse dentro de una transacción. */
  async registerTx(tx: Tx, o: RegisterOpts) {
    const amount = r2(o.amount); const date = o.date || new Date(); const method = o.method || 'Efectivo';
    if (!(amount > 0)) throw new BadRequestException('El importe debe ser mayor a cero');
    if (o.refType === 'sale') {
      await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${o.refId} FOR UPDATE`;
      const s = await tx.sale.findUnique({ where: { id: o.refId }, include: { customer: true } });
      if (!s) throw new NotFoundException('Venta no encontrada');
      if (s.status === 'Anulada') throw new BadRequestException('La venta está anulada');
      const bal = r2(n(s.total) - n(s.returned) - n(s.paid));
      if (amount > bal + 0.001) throw new BadRequestException(`El pago excede el saldo pendiente (Bs ${bal.toFixed(2)})`);
      const after = r2(bal - amount);
      await tx.sale.update({ where: { id: s.id }, data: { paid: r2(n(s.paid) + amount), status: after <= 0.001 ? 'Completada' : 'Pendiente' } });
      const p = await tx.payment.create({ data: { date, kind: 'Cobro', saleId: s.id, partyId: s.customerId, refNumber: s.number, amount, method, notes: o.notes || '' } });
      if (!o.noCash) await cashMove(tx, { type: 'Ingreso', concept: `Cobro venta ${s.number}`, amount, source: 'Cobro', date, paymentId: p.id });
      const receipt = await this.issueReceipt(tx, { ...p, amount, notes: p.notes }, { partyName: s.customer.name, partyDoc: s.customer.nit, concept: `Cobro de venta ${s.number}`, refType: 'Venta', refNumber: s.number, saleId: s.id, before: bal, after, issuedBy: o.issuedBy });
      return { payment: p, receipt };
    }
    await tx.$queryRaw`SELECT id FROM "Purchase" WHERE id = ${o.refId} FOR UPDATE`;
    const pu = await tx.purchase.findUnique({ where: { id: o.refId }, include: { supplier: true, items: true } });
    if (!pu) throw new NotFoundException('Compra no encontrada');
    if (pu.status === 'Anulada') throw new BadRequestException('La compra está anulada');
    const total = purchaseTotal(pu); const bal = r2(total - n(pu.paid));
    if (amount > bal + 0.001) throw new BadRequestException(`El pago excede el saldo pendiente (Bs ${bal.toFixed(2)})`);
    await tx.purchase.update({ where: { id: pu.id }, data: { paid: r2(n(pu.paid) + amount) } });
    const p = await tx.payment.create({ data: { date, kind: 'Pago', purchaseId: pu.id, partyId: pu.supplierId, refNumber: pu.number, amount, method, notes: o.notes || '' } });
    if (!o.noCash) await cashMove(tx, { type: 'Egreso', concept: `Pago compra ${pu.number}`, amount, source: 'Pago a proveedor', date, paymentId: p.id });
    const receipt = await this.issueReceipt(tx, p as any, { partyName: pu.supplier.name, partyDoc: pu.supplier.nit, concept: `Pago de compra ${pu.number}`, refType: 'Compra', refNumber: pu.number, purchaseId: pu.id, before: bal, after: r2(bal - amount), issuedBy: o.issuedBy });
    return { payment: p, receipt };
  }

  /** Anticipo de una reserva (ingreso a caja + recibo). */
  async depositTx(tx: Tx, r: { id: string; number: string; customerId: string }, amount: number, method: string, date: Date, issuedBy?: string) {
    const c = await tx.customer.findUnique({ where: { id: r.customerId } });
    const p = await tx.payment.create({ data: { date, kind: 'Anticipo', reservationId: r.id, partyId: r.customerId, refNumber: r.number, amount, method, notes: `Anticipo de reserva ${r.number}` } });
    await cashMove(tx, { type: 'Ingreso', concept: `Anticipo reserva ${r.number}`, amount, source: 'Anticipo', date, paymentId: p.id });
    await this.issueReceipt(tx, p as any, { partyName: c?.name || '', partyDoc: c?.nit || '', concept: `Anticipo de reserva ${r.number}`, refType: 'Reserva', refNumber: r.number, before: 0, after: 0, issuedBy });
    return p;
  }

  /** Devolución de dinero (reembolso o devolución de anticipo): egreso de caja + recibo. */
  async refundTx(tx: Tx, o: { saleId?: string; reservationId?: string; partyId: string; refNumber: string; amount: number; concept: string; date?: Date; method?: string; refType: string; issuedBy?: string }) {
    const date = o.date || new Date(); const amount = r2(o.amount);
    const c = await tx.customer.findUnique({ where: { id: o.partyId } });
    const p = await tx.payment.create({ data: { date, kind: 'Reembolso', saleId: o.saleId || null, reservationId: o.reservationId || null, partyId: o.partyId, refNumber: o.refNumber, amount, method: o.method || 'Efectivo', notes: o.concept } });
    await cashMove(tx, { type: 'Egreso', concept: o.concept, amount, source: 'Devolución', date, paymentId: p.id });
    await this.issueReceipt(tx, p as any, { partyName: c?.name || '', partyDoc: c?.nit || '', concept: o.concept, refType: o.refType, refNumber: o.refNumber, saleId: o.saleId, before: 0, after: 0, issuedBy: o.issuedBy });
    return p;
  }

  async register(dto: PaymentDto, actor?: AuthUser, req?: Request) {
    const { payment, receipt } = await this.prisma.run((tx) => this.registerTx(tx, { ...dto, issuedBy: actor?.fullName }));
    if (actor) {
      await this.audit.log({
        user: actor, action: 'PAYMENT_REGISTER', module: 'payments', entityId: payment.id,
        summary: `${payment.kind} registrado (${receipt.number}) por Bs ${r2(Number(payment.amount)).toFixed(2)} — ${payment.refNumber}`,
        metadata: { refType: dto.refType, refId: dto.refId, receiptNumber: receipt.number, amount: dto.amount },
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return { payment: toPayment({ ...payment, receipt }), receipt: toReceipt(receipt) };
  }

  async list() { return (await this.prisma.payment.findMany({ include: PAYMENT_INC, orderBy: { date: 'desc' } })).map(toPayment); }
  async receipts(q: { saleId?: string; purchaseId?: string; search?: string }) {
    const rows = await this.prisma.receipt.findMany({ where: { ...(q.saleId ? { saleId: q.saleId } : {}), ...(q.purchaseId ? { purchaseId: q.purchaseId } : {}), ...(q.search ? { OR: [{ number: { contains: q.search, mode: 'insensitive' } }, { partyName: { contains: q.search, mode: 'insensitive' } }, { refNumber: { contains: q.search, mode: 'insensitive' } }] } : {}) }, orderBy: { date: 'desc' } });
    return rows.map(toReceipt);
  }
  async receipt(id: string) { const r = await this.prisma.receipt.findUnique({ where: { id } }); if (!r) throw new NotFoundException('Recibo no encontrado'); return toReceipt(r); }
}

/** Costo total de adquisición en Bs (subtotal convertido + gastos adicionales). */
export function purchaseTotal(p: any): number {
  const rate = p.currency === 'USD' ? n(p.exchangeRate) || 1 : 1;
  const sub = (p.items || []).reduce((a: number, i: any) => a + i.qty * n(i.unitCost) - n(i.discount), 0);
  const extras = Object.values((p.extras || {}) as Record<string, any>).reduce((a: number, b: any) => a + (Number(b) || 0), 0);
  return r2(r2(sub * rate) + extras);
}

@ApiTags('Pagos y recibos')
@ApiBearerAuth()
@Controller()
export class PaymentsController {
  constructor(private s: PaymentsService) {}
  @Get('payments') @RequirePermissions('payments.read') list() { return this.s.list(); }
  @Post('payments') @RequirePermissions('payments.write') register(@Body() d: PaymentDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.register(d, actor, req); }
  @Get('receipts') @RequirePermissions('payments.read') receipts(@Query() q: any) { return this.s.receipts(q); }
  @Get('receipts/:id') @RequirePermissions('payments.read') receipt(@Param('id', SafeUuidPipe) id: string) { return this.s.receipt(id); }
}

@Module({ controllers: [PaymentsController], providers: [PaymentsService], exports: [PaymentsService] })
export class PaymentsModule {}
