import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsObject, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { PURCHASE_INC, toPurchase } from '../../common/mappers';
import { addStock, logMovement, resolveLocation } from '../../common/stock';
import { addDays, n, nextNumber, pad, parseDT, r2 } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { PaymentsModule, PaymentsService, purchaseTotal } from '../payments/payments.module';
import { createUsedTireDtoFromSpec } from './spec';
import { createUsedTireTx } from '../used-tires/used-tires.module';

export class PurchaseItemDto {
  @IsIn(['unit', 'qty']) kind: 'unit' | 'qty';
  @IsOptional() @IsString() productId?: string;
  @IsString() description: string;
  @IsInt() @Min(1) qty: number;
  @IsNumber() @Min(0) unitCost: number;
  @IsOptional() @IsNumber() @Min(0) discount?: number;
  @IsOptional() @IsObject() tire?: any;
}
export class PurchaseDto {
  @IsString() supplierId: string;
  @IsOptional() @IsString() date?: string;
  @IsIn(['Local', 'Importación']) type: 'Local' | 'Importación';
  @IsIn(['BOB', 'USD']) currency: 'BOB' | 'USD';
  @IsNumber() @Min(0.0001) exchangeRate: number;
  @IsOptional() @IsString() docNumber?: string;
  @IsString() warehouseId: string;
  @IsOptional() @IsString() locationId?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsObject() extras?: Record<string, number>;
  @IsArray() @ArrayMinSize(1, { message: 'Agregue al menos un producto a la compra' }) @ValidateNested({ each: true }) @Type(() => PurchaseItemDto) items: PurchaseItemDto[];
  @IsOptional() @IsBoolean() receiveNow?: boolean;
  @IsOptional() @IsNumber() @Min(0) paid?: number;
  @IsOptional() @IsString() method?: string;
}
export class ReceiveLineDto { @IsString() itemId: string; @IsInt() @Min(0) received: number; @IsInt() @Min(0) damaged: number; @IsOptional() @IsString() locationId?: string }
export class ReceiveDto { @IsArray() @ValidateNested({ each: true }) @Type(() => ReceiveLineDto) lines: ReceiveLineDto[]; @IsOptional() @IsString() note?: string; @IsOptional() @IsString() locationId?: string; @IsOptional() @IsString() date?: string }

@Injectable()
export class PurchasesService {
  constructor(private prisma: PrismaService, private payments: PaymentsService, private audit: AuditService) {}

  /** Costo puesto en almacén por unidad (reparte los gastos adicionales proporcionalmente). */
  private landed(p: any, it: { qty: number; unitCost: any; discount: any }) {
    const rate = p.currency === 'USD' ? n(p.exchangeRate) || 1 : 1;
    const subBs = r2((p.items as any[]).reduce((a, i) => a + i.qty * n(i.unitCost) - n(i.discount), 0) * rate);
    const extras = Object.values((p.extras || {}) as Record<string, any>).reduce((a: number, b: any) => a + (Number(b) || 0), 0);
    const lineBs = (it.qty * n(it.unitCost) - n(it.discount)) * rate; const share = subBs > 0 ? lineBs / subBs : 0;
    return it.qty > 0 ? (lineBs + extras * share) / it.qty : 0;
  }

  async createTx(tx: Tx, dto: PurchaseDto, userName?: string) {
    const sup = await tx.supplier.findUnique({ where: { id: dto.supplierId } });
    if (!sup || !sup.active) throw new BadRequestException('Seleccione un proveedor válido');
    const wh = await tx.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!wh || !wh.active) throw new BadRequestException('Seleccione un depósito de destino válido');
    if (!dto.items?.length) throw new BadRequestException('Agregue al menos un producto a la compra');
    if (Object.values(dto.extras || {}).some(v => !Number.isFinite(v) || v < 0)) throw new BadRequestException('Gastos adicionales inválidos');
    for (const it of dto.items) {
      if ((it.discount ?? 0) > it.qty * it.unitCost) throw new BadRequestException('Descuento de compra excesivo');
      if (it.kind === 'unit') { if (it.qty !== 1) throw new BadRequestException('Las llantas usadas se registran una por una'); if (!it.tire?.brand || !it.tire?.size) throw new BadRequestException('Complete marca y medida de cada llanta usada'); }
      else { const p = it.productId ? await tx.product.findUnique({ where: { id: it.productId } }) : null; if (!p?.active) throw new BadRequestException(`Producto no encontrado: ${it.description}`); }
    }
    const date = parseDT(dto.date); const num = await nextNumber(tx, 'purchase');
    const extras = { transport: 0, insurance: 0, customs: 0, tariffs: 0, storage: 0, other: 0, ...(dto.extras || {}) };
    const p = await tx.purchase.create({
      data: {
        number: 'C-' + pad(num, 5), supplierId: sup.id, date, dueDate: addDays(date, 30), type: dto.type, currency: dto.currency, exchangeRate: dto.currency === 'USD' ? dto.exchangeRate : 1, docNumber: dto.docNumber || '',
        warehouseId: wh.id, notes: dto.notes || '', country: dto.country || sup.country, status: 'Pendiente', extras,
        items: { create: dto.items.map((it, i) => ({ position: i, kind: it.kind, productId: it.kind === 'qty' ? it.productId : null, description: it.description, qty: it.qty, unitCost: it.unitCost, discount: it.discount || 0, tire: it.kind === 'unit' ? it.tire : undefined })) },
      },
    });
    if (dto.paid && dto.paid > purchaseTotal({ ...p, items: dto.items }) + 0.001) throw new BadRequestException('El pago inicial no puede superar el total de la compra');
    const full = await tx.purchase.findUniqueOrThrow({ where: { id: p.id }, include: PURCHASE_INC });
    if (dto.receiveNow) await this.receiveTx(tx, p.id, full.items.map((i) => ({ itemId: i.id, received: i.qty, damaged: 0 })), 'Recepción completa al registrar', date, dto.locationId, userName);
    if (dto.paid && dto.paid > 0) await this.payments.registerTx(tx, { refType: 'purchase', refId: p.id, amount: dto.paid, method: dto.method || 'Transferencia', date, notes: 'Pago inicial', issuedBy: userName });
    return tx.purchase.findUniqueOrThrow({ where: { id: p.id }, include: PURCHASE_INC });
  }

  async create(dto: PurchaseDto, actor?: AuthUser, req?: Request) {
    const p = await this.prisma.run((tx) => this.createTx(tx, dto, actor?.fullName));
    if (actor) {
      await this.audit.log({
        user: actor, action: 'PURCHASE_CREATE', module: 'purchases', entityId: p.id,
        summary: `Compra registrada: ${p.number} (${p.type})`,
        metadata: { number: p.number, type: p.type, status: p.status },
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toPurchase(p);
  }

  async receiveTx(tx: Tx, id: string, lines: { itemId: string; received: number; damaged: number; locationId?: string }[], note = '', date = new Date(), locationId?: string, userName?: string) {
    await tx.$queryRaw`SELECT id FROM "Purchase" WHERE id = ${id} FOR UPDATE`;
    const p = await tx.purchase.findUnique({ where: { id }, include: { items: { orderBy: { position: 'asc' } } } });
    if (!p) throw new NotFoundException('Compra no encontrada');
    if (p.status === 'Anulada') throw new BadRequestException('La compra está anulada');
    const loc = await resolveLocation(tx, p.warehouseId, locationId);
    const done: any[] = [];
    if (new Set(lines.map(l => l.itemId)).size !== lines.length) throw new BadRequestException('Líneas de recepción duplicadas');
    for (const l of lines) {
      if (!l.received && !l.damaged) continue;
      const it = p.items.find((x) => x.id === l.itemId); if (!it) throw new BadRequestException('La línea no pertenece a la compra');
      const pending = it.qty - it.received - it.damaged;
      if (l.received + l.damaged > pending) throw new BadRequestException(`Cantidad inválida en "${it.description}": pendiente ${pending}`);
      const unit = r2(this.landed(p, it));
      const lineLoc = l.locationId ? await resolveLocation(tx, p.warehouseId, l.locationId) : loc;
      if (it.kind === 'unit') {
        const spec: any = it.tire || {};
        const t = await createUsedTireTx(tx, { ...createUsedTireDtoFromSpec(spec), purchasePrice: unit, price: Math.round((unit * 1.45) / 10) * 10, supplierId: p.supplierId, origin: `Compra ${p.number}`, acquiredAt: undefined, warehouseId: p.warehouseId, locationId: lineLoc, status: l.received ? 'Disponible' : 'Dañada', purchaseId: p.id, date, userName } as any, l.received ? 'Compra recibida' : 'Dañada en recepción');
        await tx.usedTire.update({ where: { id: t.id }, data: { acquiredAt: date } });
        await tx.purchaseItem.update({ where: { id: it.id }, data: { usedTireId: t.id } });
      } else {
        const prod = await tx.product.findUniqueOrThrow({ where: { id: it.productId! } });
        if (l.received) {
          await addStock(tx, prod.id, p.warehouseId, lineLoc, l.received);
          const lotNum = await nextNumber(tx, 'lot');
          await tx.lot.create({ data: { code: 'LOT-' + pad(lotNum, 5), productId: prod.id, purchaseId: p.id, warehouseId: p.warehouseId, qty: l.received, date } });
          await logMovement(tx, { type: 'Entrada', productId: prod.id, itemCode: prod.code, itemName: prod.name, qty: l.received, reason: 'Compra recibida', doc: p.number, date, warehouseId: p.warehouseId, locationId: lineLoc, user: userName });
        }
        if (l.damaged) await logMovement(tx, { type: 'Ajuste', productId: prod.id, itemCode: prod.code, itemName: prod.name, qty: l.damaged, reason: 'Producto dañado en recepción (no ingresa a stock)', doc: p.number, date, warehouseId: p.warehouseId, user: userName });
      }
      await tx.purchaseItem.update({ where: { id: it.id }, data: { received: { increment: l.received }, damaged: { increment: l.damaged } } });
      done.push({ itemId: it.id, received: l.received, damaged: l.damaged });
    }
    if (!done.length) throw new BadRequestException('Ingrese las cantidades recibidas o dañadas');
    await tx.purchaseReception.create({ data: { purchaseId: p.id, date, note, lines: done } });
    const items = await tx.purchaseItem.findMany({ where: { purchaseId: p.id } });
    const pend = items.reduce((a, i) => a + (i.qty - i.received - i.damaged), 0);
    await tx.purchase.update({ where: { id: p.id }, data: { status: pend === 0 ? 'Recibida' : 'Parcial' } });
  }

  async receive(id: string, dto: ReceiveDto, actor?: AuthUser, req?: Request) {
    await this.prisma.run((tx) => this.receiveTx(tx, id, dto.lines, dto.note || '', parseDT(dto.date), dto.locationId, actor?.fullName));
    const res = await this.get(id);
    if (actor) {
      await this.audit.log({
        user: actor, action: 'PURCHASE_RECEIVE', module: 'purchases', entityId: id,
        summary: `Recepción registrada en compra ${res.number} (estado: ${res.status})`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return res;
  }

  async annul(id: string, actor?: AuthUser, req?: Request) {
    let number = '';
    await this.prisma.run(async (tx) => {
      const p = await tx.purchase.findUnique({ where: { id }, include: { items: true } }); if (!p) throw new NotFoundException('Compra no encontrada');
      number = p.number;
      if (p.status === 'Anulada') throw new BadRequestException('La compra ya está anulada');
      if (p.items.some((i) => i.received + i.damaged > 0)) throw new BadRequestException('No se puede anular una compra con mercadería recibida');
      if (n(p.paid) > 0) throw new BadRequestException('No se puede anular una compra con pagos registrados');
      await tx.purchase.update({ where: { id }, data: { status: 'Anulada' } });
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'PURCHASE_ANNUL', module: 'purchases', entityId: id,
        summary: `Compra anulada: ${number}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(id);
  }

  async list() { return (await this.prisma.purchase.findMany({ include: PURCHASE_INC, orderBy: { date: 'desc' } })).map(toPurchase); }
  async get(id: string) { const p = await this.prisma.purchase.findUnique({ where: { id }, include: PURCHASE_INC }); if (!p) throw new NotFoundException('Compra no encontrada'); return toPurchase(p); }
}

@ApiTags('Compras')
@ApiBearerAuth()
@Controller('purchases')
export class PurchasesController {
  constructor(private s: PurchasesService) {}
  @Get() @RequirePermissions('purchases.read') list() { return this.s.list(); }
  @Get(':id') @RequirePermissions('purchases.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('purchases.write') create(@Body() d: PurchaseDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(d, actor, req); }
  @Post(':id/receive') @RequirePermissions('purchases.write') receive(@Param('id', SafeUuidPipe) id: string, @Body() d: ReceiveDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.receive(id, d, actor, req); }
  @Post(':id/annul') @RequirePermissions('purchases.write') annul(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.annul(id, actor, req); }
}
@Module({ imports: [PaymentsModule], controllers: [PurchasesController], providers: [PurchasesService], exports: [PurchasesService] })
export class PurchasesModule {}
