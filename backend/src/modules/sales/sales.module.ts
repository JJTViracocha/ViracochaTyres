import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { SALE_INC, toReturn, toSale, toWarranty } from '../../common/mappers';
import { logMovement, restockLocation, takeStock, cashMove } from '../../common/stock';
import { addDays, n, nextNumber, pad, parseDT, r2, fmtD } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { PaymentsModule, PaymentsService } from '../payments/payments.module';

export class SaleItemDto {
  @IsIn(['unit', 'qty']) kind: 'unit' | 'qty';
  @IsString() refId: string;
  @IsInt() @Min(1) qty: number;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsNumber() @Min(0) discount?: number;
}
export class SaleDto {
  @IsString() customerId: string;
  @IsOptional() @IsIn(['Contado', 'Crédito', 'Mayorista']) type?: 'Contado' | 'Crédito' | 'Mayorista';
  @IsString() warehouseId: string;
  @IsOptional() @IsString() payMethod?: string;
  @IsOptional() @IsNumber() @Min(0) discount?: number;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ArrayMinSize(1, { message: 'Agregue al menos un producto a la venta' }) @ValidateNested({ each: true }) @Type(() => SaleItemDto) items: SaleItemDto[];
  @IsOptional() @IsNumber() @Min(0) paid?: number;
  @IsOptional() @IsString() date?: string;
}
export class ReturnDto { @IsString() saleId: string; @IsString() itemId: string; @IsInt() @Min(1) qty: number; @IsString() reason: string; @IsOptional() @IsString() notes?: string; @IsOptional() @IsString() date?: string }
export class ReviewDto { @IsIn(['Reingresado', 'Descartado']) resolution: 'Reingresado' | 'Descartado'; @IsOptional() @IsString() notes?: string }
export class AnnulDto { @IsOptional() @IsString() reason?: string }

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService, private payments: PaymentsService, private audit: AuditService) {}

  async createTx(tx: Tx, dto: SaleDto, extra: { reservationId?: string; quotationId?: string; userName?: string } = {}) {
    const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer || !customer.active) throw new BadRequestException('Seleccione un cliente válido');
    const wh = await tx.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!wh || !wh.active) throw new BadRequestException('Seleccione un depósito válido');
    if (!dto.items?.length) throw new BadRequestException('Agregue al menos un producto a la venta');
    const date = parseDT(dto.date);
    const lines: any[] = []; const seen = new Set<string>();
    for (const l of dto.items) {
      if (l.kind === 'unit' && l.qty !== 1) throw new BadRequestException('Seleccione una sola llanta usada por línea');
      if ((l.discount ?? 0) > l.qty * l.price) throw new BadRequestException('El descuento supera el importe de la línea');
      if (l.kind === 'unit') {
        const t = await tx.usedTire.findUnique({ where: { id: l.refId } });
        if (!t || !t.active) throw new BadRequestException('Llanta usada no encontrada');
        if (seen.has(t.id)) throw new BadRequestException(`La llanta ${t.code} está repetida en la venta`);
        seen.add(t.id);
        if (t.status === 'Vendida') throw new BadRequestException(`La llanta ${t.code} ya fue vendida`);
        if (t.status === 'Reservada') throw new BadRequestException(`La llanta ${t.code} está reservada`);
        if (t.status !== 'Disponible') throw new BadRequestException(`La llanta ${t.code} no está disponible (${t.status})`);
        if (t.warehouseId !== wh.id) throw new BadRequestException(`La llanta ${t.code} se encuentra en otro depósito`);
        lines.push({ kind: 'unit', usedTireId: t.id, code: t.code, description: `${t.brand} ${t.model} ${t.size} (usada, trilla ${t.treadMm} mm)`, qty: 1, suggested: n(t.price), price: l.price, discount: l.discount || 0, cost: n(t.purchasePrice), warrantyDays: 30 });
      } else {
        const p = await tx.product.findUnique({ where: { id: l.refId }, include: { category: true } });
        if (!p || !p.active) throw new BadRequestException('Producto no disponible');
        lines.push({ kind: 'qty', productId: p.id, code: p.code, description: p.name + (p.size ? ` ${p.size}` : ''), qty: l.qty, suggested: n(p.price), price: l.price, discount: l.discount || 0, cost: n(p.cost), warrantyDays: p.category.name === 'Llanta nueva' ? 180 : 0, name: p.name });
      }
    }
    const sub = lines.reduce((a, x) => a + x.qty * x.price - x.discount, 0);
    const total = r2(sub - (dto.discount || 0));
    if (total < 0) throw new BadRequestException('El descuento no puede superar el total');
    const paid = dto.paid || 0;
    if (paid > total + 0.001) throw new BadRequestException('El monto pagado no puede superar el total de la venta');
    const num = await nextNumber(tx, 'sale');
    const sale = await tx.sale.create({
      data: {
        number: 'V-' + pad(num, 5), date, dueDate: addDays(date, dto.type === 'Crédito' ? 30 : 7), customerId: customer.id, type: dto.type || 'Contado', warehouseId: wh.id, payMethod: dto.payMethod || 'Efectivo',
        discount: dto.discount || 0, notes: dto.notes || '', status: 'Pendiente', total, reservationId: extra.reservationId, quotationId: extra.quotationId,
        items: { create: lines.map((x, i) => ({ position: i, kind: x.kind, productId: x.productId, usedTireId: x.usedTireId, code: x.code, description: x.description, qty: x.qty, suggested: x.suggested, price: x.price, discount: x.discount, cost: x.cost })) },
      },
    });
    for (const x of lines) {
      if (x.kind === 'unit') {
        const r = await tx.usedTire.updateMany({ where: { id: x.usedTireId, status: 'Disponible' }, data: { status: 'Vendida', saleId: sale.id, reservationId: null } });
        if (r.count !== 1) throw new BadRequestException(`La llanta ${x.code} ya no está disponible (fue vendida o reservada)`);
        const t = await tx.usedTire.findUnique({ where: { id: x.usedTireId } });
        await logMovement(tx, { type: 'Salida', usedTireId: x.usedTireId, itemCode: x.code, itemName: x.description, qty: 1, reason: 'Venta', doc: sale.number, date, warehouseId: wh.id, locationId: t?.locationId, user: extra.userName });
      } else {
        const alloc = await takeStock(tx, x.productId, wh.id, x.qty, x.name);
        for (const a of alloc) await logMovement(tx, { type: 'Salida', productId: x.productId, itemCode: x.code, itemName: x.name, qty: a.qty, reason: 'Venta', doc: sale.number, date, warehouseId: wh.id, locationId: a.locationId, user: extra.userName });
      }
      if (x.warrantyDays > 0) await tx.warranty.create({ data: { saleId: sale.id, customerId: customer.id, description: x.description, code: x.code, startsAt: date, expires: addDays(date, x.warrantyDays) } });
    }
    if (total === 0) await tx.sale.update({ where: { id: sale.id }, data: { status: 'Completada' } });
    else if (paid > 0) await this.payments.registerTx(tx, { refType: 'sale', refId: sale.id, amount: paid, method: dto.payMethod, date, notes: 'Pago inicial', issuedBy: extra.userName });
    return tx.sale.findUniqueOrThrow({ where: { id: sale.id }, include: SALE_INC });
  }

  async create(dto: SaleDto, actor?: AuthUser, req?: Request) {
    const s = await this.prisma.run((tx) => this.createTx(tx, dto, { userName: actor?.fullName }));
    if (actor) {
      await this.audit.log({
        user: actor, action: 'SALE_CREATE', module: 'sales', entityId: s.id,
        summary: `Venta registrada: ${s.number} por Bs ${n(s.total).toFixed(2)}`,
        metadata: { number: s.number, total: n(s.total), paid: n(s.paid), status: s.status },
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toSale(s);
  }

  async list() { return (await this.prisma.sale.findMany({ include: SALE_INC, orderBy: { date: 'desc' } })).map(toSale); }
  async get(id: string) { const s = await this.prisma.sale.findUnique({ where: { id }, include: SALE_INC }); if (!s) throw new NotFoundException('Venta no encontrada'); return toSale(s); }

  async annul(id: string, reason = '', actor?: AuthUser, req?: Request) {
    let number = '';
    await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${id} FOR UPDATE`;
      const s = await tx.sale.findUnique({ where: { id }, include: { items: true, payments: true } });
      if (!s) throw new NotFoundException('Venta no encontrada');
      number = s.number;
      if (s.status === 'Anulada') throw new BadRequestException('La venta ya está anulada');
      const pendingReturns = await tx.saleReturn.count({ where: { saleId: id, resolution: 'Pendiente de revisión' } });
      if (pendingReturns) throw new BadRequestException('La venta tiene devoluciones pendientes de revisión; resuélvalas antes de anular');
      for (const it of s.items) {
        const back = it.qty - it.returned; if (back <= 0) continue;
        if (it.kind === 'unit' && it.usedTireId) {
          const t = await tx.usedTire.update({ where: { id: it.usedTireId }, data: { status: 'Disponible', saleId: null } });
          await logMovement(tx, { type: 'Entrada', usedTireId: t.id, itemCode: t.code, itemName: it.description, qty: 1, reason: 'Anulación de venta', doc: s.number, warehouseId: t.warehouseId, locationId: t.locationId, user: actor?.fullName });
        } else if (it.productId) {
          const loc = await restockLocation(tx, it.productId, s.warehouseId);
          await tx.stockLevel.upsert({ where: { productId_locationId: { productId: it.productId, locationId: loc } }, create: { productId: it.productId, warehouseId: s.warehouseId, locationId: loc, available: back }, update: { available: { increment: back } } });
          await logMovement(tx, { type: 'Entrada', productId: it.productId, itemCode: it.code, itemName: it.description, qty: back, reason: 'Anulación de venta', doc: s.number, warehouseId: s.warehouseId, locationId: loc, user: actor?.fullName });
        }
      }
      const live = s.payments.filter((p) => !p.voided);
      const net = r2(live.filter((p) => p.kind !== 'Reembolso').reduce((a, p) => a + n(p.amount), 0) - live.filter((p) => p.kind === 'Reembolso').reduce((a, p) => a + n(p.amount), 0));
      await tx.payment.updateMany({ where: { saleId: id }, data: { voided: true } });
      if (net > 0) await cashMove(tx, { type: 'Egreso', concept: `Anulación venta ${s.number}${reason ? ' — ' + reason : ''}`, amount: net, source: 'Anulación' });
      await tx.sale.update({ where: { id }, data: { status: 'Anulada', notes: (s.notes ? s.notes + ' | ' : '') + 'ANULADA' + (reason ? ': ' + reason : '') } });
      await tx.warranty.updateMany({ where: { saleId: id }, data: { status: 'Vencida' } });
      if (s.reservationId) await tx.reservation.updateMany({ where: { id: s.reservationId }, data: { notes: 'Venta anulada' } });
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'SALE_ANNUL', module: 'sales', entityId: id,
        summary: `Venta anulada: ${number}${reason ? ' (' + reason + ')' : ''}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(id);
  }

  /** Devolución ligada a la venta original. La mercadería NO vuelve a inventario hasta su revisión. */
  async createReturn(dto: ReturnDto, actor?: AuthUser, req?: Request) {
    const id = await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${dto.saleId} FOR UPDATE`;
      const s = await tx.sale.findUnique({ where: { id: dto.saleId }, include: { items: true } });
      if (!s) throw new NotFoundException('Venta no encontrada');
      if (s.status === 'Anulada') throw new BadRequestException('No se puede devolver sobre una venta anulada');
      const it = s.items.find((x) => x.id === dto.itemId); if (!it) throw new BadRequestException('El producto no pertenece a la venta');
      if (dto.qty > it.qty - it.returned) throw new BadRequestException(`Cantidad inválida: máximo ${it.qty - it.returned}`);
      const date = parseDT(dto.date);
      // Distribuir el descuento general por importe. Las diferencias acumuladas conservan los centavos.
      const net = (line: typeof it) => r2(n(line.price) * line.qty - n(line.discount));
      const subtotal = s.items.reduce((sum, line) => sum + net(line), 0);
      const before = s.items.filter(line => line.position < it.position).reduce((sum, line) => sum + net(line), 0);
      const share = (qty: number) => subtotal > 0 ? r2(n(s.total) * (before + net(it) * qty / it.qty) / subtotal) : 0;
      const amount = Math.max(0, r2(Math.min(n(s.total) - n(s.returned), share(it.returned + dto.qty) - share(it.returned))));
      await tx.saleItem.update({ where: { id: it.id }, data: { returned: { increment: dto.qty } } });
      let paid = n(s.paid); const returned = r2(n(s.returned) + amount);
      const over = r2(paid - (n(s.total) - returned));
      if (it.kind === 'unit' && it.usedTireId) {
        const t = await tx.usedTire.update({ where: { id: it.usedTireId }, data: { status: 'En revisión', saleId: null } });
        await logMovement(tx, { type: 'Ajuste', usedTireId: t.id, itemCode: t.code, itemName: it.description, qty: 1, reason: 'Devolución: pendiente de revisión', doc: s.number, date, warehouseId: t.warehouseId, locationId: t.locationId, user: actor?.fullName });
      } else {
        await logMovement(tx, { type: 'Ajuste', productId: it.productId, itemCode: it.code, itemName: it.description, qty: dto.qty, reason: 'Devolución: pendiente de revisión (aún no ingresa a stock)', doc: s.number, date, warehouseId: s.warehouseId, user: actor?.fullName });
      }
      const num = 'DV-' + pad(await nextNumber(tx, 'return'), 5);
      const r = await tx.saleReturn.create({ data: { number: num, date, saleId: s.id, saleItemId: it.id, description: it.description, qty: dto.qty, amount, reason: dto.reason, notes: dto.notes || '' } });
      if (over > 0.001) {
        paid = r2(paid - over);
        await this.payments.refundTx(tx, { saleId: s.id, partyId: s.customerId, refNumber: s.number, amount: over, concept: `Reembolso por devolución ${num}`, date, refType: 'Venta', issuedBy: actor?.fullName });
      }
      const bal = r2(n(s.total) - returned - paid);
      await tx.sale.update({ where: { id: s.id }, data: { returned, paid, status: bal <= 0.001 ? 'Completada' : 'Pendiente' } });
      await tx.warranty.updateMany({ where: { saleId: s.id, code: it.code }, data: { status: 'Vencida' } });
      return r.id;
    });
    const r = await this.prisma.saleReturn.findUniqueOrThrow({ where: { id }, include: { sale: true } });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'SALE_RETURN_CREATE', module: 'sales', entityId: r.id,
        summary: `Devolución registrada ${r.number} sobre venta ${r.sale.number}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toReturn(r);
  }

  /** Revisión posterior: reingresar a inventario o descartar. */
  async reviewReturn(id: string, dto: ReviewDto, actor?: AuthUser, req?: Request) {
    await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "SaleReturn" WHERE id = ${id} FOR UPDATE`;
      const r = await tx.saleReturn.findUnique({ where: { id }, include: { sale: true, saleItem: true } });
      if (!r) throw new NotFoundException('Devolución no encontrada');
      if (r.resolution !== 'Pendiente de revisión') throw new BadRequestException('La devolución ya fue revisada');
      const it = r.saleItem;
      if (it.kind === 'unit' && it.usedTireId) {
        const t = await tx.usedTire.update({ where: { id: it.usedTireId }, data: { status: dto.resolution === 'Reingresado' ? 'Disponible' : 'Dañada', published: dto.resolution === 'Reingresado' ? undefined : false } });
        await logMovement(tx, { type: dto.resolution === 'Reingresado' ? 'Entrada' : 'Ajuste', usedTireId: t.id, itemCode: t.code, itemName: it.description, qty: 1, reason: dto.resolution === 'Reingresado' ? 'Devolución revisada: vuelve a disponible' : 'Devolución revisada: descartada', doc: r.number, warehouseId: t.warehouseId, locationId: t.locationId, user: actor?.fullName });
      } else if (it.productId) {
        if (dto.resolution === 'Reingresado') {
          const loc = await restockLocation(tx, it.productId, r.sale.warehouseId);
          await tx.stockLevel.upsert({ where: { productId_locationId: { productId: it.productId, locationId: loc } }, create: { productId: it.productId, warehouseId: r.sale.warehouseId, locationId: loc, available: r.qty }, update: { available: { increment: r.qty } } });
          await logMovement(tx, { type: 'Entrada', productId: it.productId, itemCode: it.code, itemName: it.description, qty: r.qty, reason: 'Devolución revisada: reingresa a stock', doc: r.number, warehouseId: r.sale.warehouseId, locationId: loc, user: actor?.fullName });
        } else await logMovement(tx, { type: 'Ajuste', productId: it.productId, itemCode: it.code, itemName: it.description, qty: r.qty, reason: 'Devolución revisada: descartada (no ingresa a stock)', doc: r.number, warehouseId: r.sale.warehouseId, user: actor?.fullName });
      }
      await tx.saleReturn.update({ where: { id }, data: { resolution: dto.resolution, notes: dto.notes ? (r.notes ? r.notes + ' | ' : '') + dto.notes : r.notes, reviewedAt: new Date() } });
    });
    const out = toReturn(await this.prisma.saleReturn.findUniqueOrThrow({ where: { id }, include: { sale: true } }));
    if (actor) {
      await this.audit.log({
        user: actor, action: 'SALE_RETURN_REVIEW', module: 'sales', entityId: id,
        summary: `Devolución ${out.number} revisada: ${dto.resolution}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return out;
  }

  async returns() { return (await this.prisma.saleReturn.findMany({ include: { sale: true }, orderBy: { date: 'desc' } })).map(toReturn); }
  async warranties() {
    const t = fmtD(new Date());
    return (await this.prisma.warranty.findMany({ include: { sale: true }, orderBy: { startsAt: 'desc' } })).map(toWarranty).map((w) => (w.status === 'Vigente' && w.expires < t ? { ...w, status: 'Vencida' } : w));
  }
  async claimWarranty(id: string, actor?: AuthUser, req?: Request) {
    const w = await this.prisma.warranty.findUnique({ where: { id } }); if (!w) throw new NotFoundException('Garantía no encontrada');
    if (w.status !== 'Vigente' || fmtD(w.expires) < fmtD(new Date())) throw new BadRequestException('La garantía no está vigente');
    if (!(await this.prisma.warranty.updateMany({ where: { id, status: 'Vigente' }, data: { status: 'Reclamada' } })).count) throw new BadRequestException('La garantía ya no está vigente');
    if (actor) {
      await this.audit.log({ user: actor, action: 'WARRANTY_CLAIM', module: 'sales', entityId: id, summary: `Reclamo de garantía registrado (${w.code})`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    }
    return { ok: true };
  }
}

@ApiTags('Ventas')
@ApiBearerAuth()
@Controller('sales')
export class SalesController {
  constructor(private s: SalesService) {}
  @Get() @RequirePermissions('sales.read') list() { return this.s.list(); }
  @Get('returns') @RequirePermissions('sales.read') returns() { return this.s.returns(); }
  @Post('returns') @RequirePermissions('sales.write') createReturn(@Body() d: ReturnDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.createReturn(d, actor, req); }
  @Post('returns/:id/review') @RequirePermissions('sales.write') review(@Param('id', SafeUuidPipe) id: string, @Body() d: ReviewDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.reviewReturn(id, d, actor, req); }
  @Get('warranties') @RequirePermissions('sales.read') warranties() { return this.s.warranties(); }
  @Post('warranties/:id/claim') @RequirePermissions('sales.write') claim(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.claimWarranty(id, actor, req); }
  @Get(':id') @RequirePermissions('sales.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('sales.write') create(@Body() d: SaleDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(d, actor, req); }
  @Post(':id/annul') @RequirePermissions('sales.write') annul(@Param('id', SafeUuidPipe) id: string, @Body() d: AnnulDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.annul(id, d?.reason, actor, req); }
}
@Module({ imports: [PaymentsModule], controllers: [SalesController], providers: [SalesService], exports: [SalesService] })
export class SalesModule {}
