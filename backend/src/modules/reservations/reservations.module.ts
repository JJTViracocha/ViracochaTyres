import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { toReservation } from '../../common/mappers';
import { logMovement, releaseReserved, reserveStock } from '../../common/stock';
import { n, nextNumber, pad, parseDT, r2, fmtD } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { PaymentsModule, PaymentsService } from '../payments/payments.module';
import { SalesModule, SalesService } from '../sales/sales.module';

export class ReservationDto {
  @IsString() customerId: string;
  @IsIn(['unit', 'qty']) kind: 'unit' | 'qty';
  @IsString() refId: string;
  @IsOptional() @IsInt() @Min(1) qty?: number;
  @IsOptional() @IsString() warehouseId?: string;
  @IsString() due: string;
  @IsOptional() @IsNumber() @Min(0) deposit?: number;
  @IsOptional() @IsString() method?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() date?: string;
}

@Injectable()
export class ReservationsService {
  constructor(private prisma: PrismaService, private payments: PaymentsService, private sales: SalesService, private audit: AuditService) {}

  private async release(tx: Tx, r: any) {
    if (r.kind === 'unit' && r.usedTireId) await tx.usedTire.updateMany({ where: { id: r.usedTireId, status: 'Reservada', reservationId: r.id }, data: { status: 'Disponible', reservationId: null } });
    else if (r.productId) await releaseReserved(tx, r.productId, r.warehouseId, r.qty);
  }

  async create(dto: ReservationDto, actor?: AuthUser, req?: Request) {
    const id = await this.prisma.run(async (tx) => {
      const c = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!c || !c.active) throw new BadRequestException('Seleccione un cliente válido');
      const date = parseDT(dto.date); const due = parseDT(dto.due);
      if (fmtD(due) < fmtD(date)) throw new BadRequestException('El vencimiento no puede ser anterior a la fecha de reserva');
      const num = await nextNumber(tx, 'reservation'); const number = 'RES-' + pad(num, 4);
      let description = '', warehouseId = dto.warehouseId || '', productId: string | null = null, usedTireId: string | null = null, qty = dto.qty || 1;
      const resv = await tx.reservation.create({ data: { number, customerId: c.id, kind: dto.kind, warehouseId: 'pending', description: 'pending', qty: 1, date, due, deposit: dto.deposit || 0, notes: dto.notes || '' } });
      if (dto.kind === 'unit') {
        const t = await tx.usedTire.findUnique({ where: { id: dto.refId } }); if (!t || !t.active) throw new BadRequestException('Llanta no encontrada');
        const r = await tx.usedTire.updateMany({ where: { id: t.id, status: 'Disponible' }, data: { status: 'Reservada', reservationId: resv.id } });
        if (r.count !== 1) throw new BadRequestException(`La llanta ${t.code} no está disponible (${t.status}); no puede reservarse`);
        usedTireId = t.id; warehouseId = t.warehouseId; qty = 1; description = `${t.code} · ${t.brand} ${t.model} ${t.size}`;
        await logMovement(tx, { type: 'Ajuste', usedTireId: t.id, itemCode: t.code, itemName: description, qty: 1, reason: 'Reserva', doc: number, date, warehouseId, locationId: t.locationId, user: actor?.fullName });
      } else {
        const p = await tx.product.findUnique({ where: { id: dto.refId } }); if (!p || !p.active) throw new BadRequestException('Producto no encontrado');
        const warehouse = await tx.warehouse.findFirst({ where: { active: true, id: warehouseId || undefined }, orderBy: { code: 'asc' } });
        if (!warehouse) throw new BadRequestException('Seleccione un depósito activo');
        warehouseId = warehouse.id;
        await reserveStock(tx, p.id, warehouseId, qty, p.name);
        productId = p.id; description = `${p.code} · ${p.name}`;
        await logMovement(tx, { type: 'Ajuste', productId: p.id, itemCode: p.code, itemName: p.name, qty, reason: 'Reserva', doc: number, date, warehouseId, user: actor?.fullName });
      }
      await tx.reservation.update({ where: { id: resv.id }, data: { productId, usedTireId, warehouseId, description, qty } });
      if ((dto.deposit || 0) > 0) await this.payments.depositTx(tx, { id: resv.id, number, customerId: c.id }, dto.deposit!, dto.method || 'Efectivo', date, actor?.fullName);
      return resv.id;
    });
    const out = await this.get(id);
    if (actor) {
      await this.audit.log({ user: actor, action: 'RESERVATION_CREATE', module: 'reservations', entityId: id, summary: `Reserva creada: ${out.number} (${out.description})`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    }
    return out;
  }

  /** Marca como vencidas las reservas pasadas de fecha y libera sus unidades. */
  async expireOverdue() {
    await this.prisma.run(async (tx) => {
      const due = await tx.reservation.findMany({ where: { status: { in: ['Pendiente', 'Confirmada'] }, due: { lt: parseDT(fmtD(new Date())) } } });
      for (const r of due) {
        const expired = await tx.reservation.updateMany({ where: { id: r.id, status: r.status, due: r.due }, data: { status: 'Vencida' } });
        if (expired.count) await this.release(tx, r);
      }
    });
  }
  async list() { await this.expireOverdue(); return (await this.prisma.reservation.findMany({ orderBy: { date: 'desc' } })).map(toReservation); }
  async get(id: string) { const r = await this.prisma.reservation.findUnique({ where: { id } }); if (!r) throw new NotFoundException('Reserva no encontrada'); return toReservation(r); }
  async confirm(id: string, actor?: AuthUser, req?: Request) {
    const r = await this.prisma.reservation.findUnique({ where: { id } }); if (!r) throw new NotFoundException('Reserva no encontrada');
    if (r.status !== 'Pendiente') throw new BadRequestException('Solo se pueden confirmar reservas pendientes');
    const confirmed = await this.prisma.reservation.updateMany({ where: { id, status: 'Pendiente', due: { gte: parseDT(fmtD(new Date())) } }, data: { status: 'Confirmada' } });
    if (!confirmed.count) throw new BadRequestException('La reserva venció o cambió de estado');
    if (actor) await this.audit.log({ user: actor, action: 'RESERVATION_CONFIRM', module: 'reservations', entityId: id, summary: `Reserva confirmada: ${r.number}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.get(id);
  }
  async cancel(id: string, actor?: AuthUser, req?: Request) {
    let number = '';
    await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Reservation" WHERE id = ${id} FOR UPDATE`;
      const r = await tx.reservation.findUnique({ where: { id } }); if (!r) throw new NotFoundException('Reserva no encontrada');
      number = r.number;
      if (!['Pendiente', 'Confirmada'].includes(r.status)) throw new BadRequestException('La reserva ya no está activa');
      await this.release(tx, r); await tx.reservation.update({ where: { id }, data: { status: 'Cancelada' } });
      if (n(r.deposit) > 0) await this.payments.refundTx(tx, { reservationId: r.id, partyId: r.customerId, refNumber: r.number, amount: n(r.deposit), concept: `Devolución de anticipo ${r.number}`, refType: 'Reserva', issuedBy: actor?.fullName });
    });
    if (actor) await this.audit.log({ user: actor, action: 'RESERVATION_CANCEL', module: 'reservations', entityId: id, summary: `Reserva cancelada: ${number}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.get(id);
  }

  /** Convierte la reserva en venta: libera la unidad reservada, crea la venta y aplica el anticipo como pago (sin duplicar caja). */
  async convert(id: string, body: { warehouseId?: string; payMethod?: string } = {}, actor?: AuthUser, req?: Request) {
    let number = '';
    const saleId = await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Reservation" WHERE id = ${id} FOR UPDATE`;
      const r = await tx.reservation.findUnique({ where: { id } }); if (!r) throw new NotFoundException('Reserva no encontrada');
      number = r.number;
      if (!['Pendiente', 'Confirmada'].includes(r.status)) throw new BadRequestException('La reserva ya no está activa');
      if (fmtD(r.due) < fmtD(new Date())) throw new BadRequestException('La reserva venció');
      await this.release(tx, r);
      const price = r.kind === 'unit' ? n((await tx.usedTire.findUniqueOrThrow({ where: { id: r.usedTireId! } })).price) : n((await tx.product.findUniqueOrThrow({ where: { id: r.productId! } })).price);
      const sale = await this.sales.createTx(tx, { customerId: r.customerId, type: 'Contado', warehouseId: r.warehouseId, payMethod: body.payMethod || 'Efectivo', discount: 0, notes: `Generada desde reserva ${r.number}`, items: [{ kind: r.kind as any, refId: (r.kind === 'unit' ? r.usedTireId : r.productId)!, qty: r.qty, price, discount: 0 }], paid: 0 }, { reservationId: r.id, userName: actor?.fullName });
      const dep = await tx.payment.findMany({ where: { reservationId: r.id, kind: 'Anticipo', voided: false } });
      const applied = r2(Math.min(dep.reduce((a, p) => a + n(p.amount), 0), n(sale.total)));
      if (applied > 0) {
        await tx.payment.updateMany({ where: { id: { in: dep.map((d) => d.id) } }, data: { saleId: sale.id } });
        await tx.receipt.updateMany({ where: { paymentId: { in: dep.map((d) => d.id) } }, data: { saleId: sale.id } });
        await tx.sale.update({ where: { id: sale.id }, data: { paid: applied, status: n(sale.total) - applied <= 0.001 ? 'Completada' : 'Pendiente' } });
      }
      const depositTotal = r2(dep.reduce((a, p) => a + n(p.amount), 0));
      if (depositTotal - applied > 0.001) await this.payments.refundTx(tx, { saleId: sale.id, partyId: r.customerId, refNumber: r.number, amount: r2(depositTotal - applied), concept: `Devolución de excedente de anticipo ${r.number}`, refType: 'Reserva', issuedBy: actor?.fullName });
      await tx.reservation.update({ where: { id }, data: { status: 'Convertida en venta', saleId: sale.id } });
      return sale.id;
    });
    if (actor) await this.audit.log({ user: actor, action: 'RESERVATION_CONVERT', module: 'reservations', entityId: id, summary: `Reserva ${number} convertida en venta`, metadata: { saleId }, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return { saleId, reservation: await this.get(id) };
  }
}

@ApiTags('Reservas')
@ApiBearerAuth()
@Controller('reservations')
export class ReservationsController {
  constructor(private s: ReservationsService) {}
  @Get() @RequirePermissions('reservations.read') list() { return this.s.list(); }
  @Get(':id') @RequirePermissions('reservations.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('reservations.write') create(@Body() d: ReservationDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(d, actor, req); }
  @Post(':id/confirm') @RequirePermissions('reservations.write') confirm(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.confirm(id, actor, req); }
  @Post(':id/cancel') @RequirePermissions('reservations.write') cancel(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.cancel(id, actor, req); }
  @Post(':id/convert') @RequirePermissions('reservations.write', 'sales.write') convert(@Param('id', SafeUuidPipe) id: string, @Body() b: any, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.convert(id, b, actor, req); }
}
@Module({ imports: [PaymentsModule, SalesModule], controllers: [ReservationsController], providers: [ReservationsService], exports: [ReservationsService] })
export class ReservationsModule {}
