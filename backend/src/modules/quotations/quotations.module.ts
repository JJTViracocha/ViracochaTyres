import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsDateString, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { QUOTATION_INC, toQuotation } from '../../common/mappers';
import { fmtD, n, nextNumber, pad, parseDT, r2 } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { SalesModule, SalesService } from '../sales/sales.module';
import { SettingsModule, SettingsService } from '../settings/settings.module';

export class QuotationItemDto {
  @IsIn(['unit', 'qty']) kind: 'unit' | 'qty'; @IsString() refId: string; @IsInt() @Min(1) qty: number; @IsNumber() @Min(0) price: number; @IsOptional() @IsNumber() @Min(0) discount?: number;
}
export class QuotationDto {
  @IsOptional() @IsString() customerId?: string; @IsOptional() @IsString() customerName?: string; @IsOptional() @IsString() customerNit?: string; @IsOptional() @IsString() customerPhone?: string; @IsOptional() @IsString() customerEmail?: string;
  @IsOptional() @IsBoolean() saveCustomer?: boolean;
  @IsDateString({ strict: true }) validUntil: string; @IsOptional() @IsString() date?: string;
  @IsArray() @ArrayMinSize(1, { message: 'Agregue al menos un producto a la cotización' }) @ValidateNested({ each: true }) @Type(() => QuotationItemDto) items: QuotationItemDto[];
  @IsOptional() @IsNumber() @Min(0) discount?: number; @IsOptional() @IsString() notes?: string; @IsOptional() @IsString() conditions?: string;
}
export class ConvertDto { @IsString() warehouseId: string; @IsOptional() @IsString() payMethod?: string; @IsOptional() @IsIn(['Contado', 'Crédito', 'Mayorista']) type?: 'Contado' | 'Crédito' | 'Mayorista'; @IsOptional() @IsNumber() @Min(0) paid?: number }

@Injectable()
export class QuotationsService {
  constructor(private prisma: PrismaService, private sales: SalesService, private settings: SettingsService, private audit: AuditService) {}
  private async buildItems(tx: Tx, items: QuotationItemDto[]) {
    const out: any[] = [];
    for (const [i, l] of items.entries()) {
      if (l.kind === 'unit' && l.qty !== 1) throw new BadRequestException('Seleccione una sola llanta usada por línea');
      if ((l.discount ?? 0) > l.qty * l.price) throw new BadRequestException('El descuento supera el importe de la línea');
      if (l.kind === 'unit') {
        const t = await tx.usedTire.findUnique({ where: { id: l.refId } });
        if (!t || !t.active) throw new BadRequestException('Llanta usada no encontrada');
        if (t.status === 'Vendida') throw new BadRequestException(`La llanta ${t.code} ya fue vendida`);
        out.push({ position: i, kind: 'unit', usedTireId: t.id, code: t.code, description: `${t.brand} ${t.model} ${t.size} (usada, trilla ${t.treadMm} mm)`, qty: 1, price: l.price, discount: l.discount || 0 });
      } else {
        const p = await tx.product.findUnique({ where: { id: l.refId } });
        if (!p || !p.active) throw new BadRequestException('Producto no disponible');
        out.push({ position: i, kind: 'qty', productId: p.id, code: p.code, description: p.name + (p.size ? ` ${p.size}` : ''), qty: l.qty, price: l.price, discount: l.discount || 0 });
      }
    }
    return out;
  }
  private total(items: { qty: number; price: number; discount: number }[], discount: number) {
    const t = r2(items.reduce((a, x) => a + x.qty * x.price - x.discount, 0) - discount);
    if (t < 0) throw new BadRequestException('El descuento no puede superar el total');
    return t;
  }
  private async customerData(tx: Tx, d: QuotationDto) {
    if (d.customerId) {
      const c = await tx.customer.findUnique({ where: { id: d.customerId } }); if (!c) throw new BadRequestException('Cliente no encontrado');
      return { customerId: c.id, customerName: c.name, customerNit: c.nit, customerPhone: c.phone || c.whatsapp, customerEmail: c.email };
    }
    if (!d.customerName?.trim()) throw new BadRequestException('Seleccione un cliente o ingrese el nombre del cliente');
    let customerId: string | null = null;
    if (d.saveCustomer) customerId = (await tx.customer.create({ data: { name: d.customerName.trim(), nit: d.customerNit || '', phone: d.customerPhone || '', whatsapp: d.customerPhone || '', email: d.customerEmail || '', type: 'Persona natural' } })).id;
    return { customerId, customerName: d.customerName.trim(), customerNit: d.customerNit || '', customerPhone: d.customerPhone || '', customerEmail: d.customerEmail || '' };
  }
  async create(d: QuotationDto, actor?: AuthUser, req?: Request) {
    const id = await this.prisma.run(async (tx) => {
      const date = parseDT(d.date); const validUntil = parseDT(d.validUntil);
      if (fmtD(validUntil) < fmtD(date)) throw new BadRequestException('El vencimiento no puede ser anterior a la fecha de la cotización');
      const items = await this.buildItems(tx, d.items); const total = this.total(items, d.discount || 0); const cust = await this.customerData(tx, d);
      const conditions = d.conditions ?? (await this.settings.get()).quotationConditions;
      const num = await nextNumber(tx, 'quotation');
      const q = await tx.quotation.create({ data: { number: 'COT-' + pad(num, 6), date, validUntil, ...cust, status: 'Pendiente', discount: d.discount || 0, total, notes: d.notes || '', conditions, items: { create: items } } });
      return q.id;
    });
    const out = await this.get(id);
    if (actor) await this.audit.log({ user: actor, action: 'QUOTATION_CREATE', module: 'quotations', entityId: id, summary: `Cotización creada: ${out.number} (${out.customerName})`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return out;
  }
  async update(id: string, d: QuotationDto, actor?: AuthUser, req?: Request) {
    let number = '';
    await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Quotation" WHERE id = ${id} FOR UPDATE`;
      const q = await tx.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Cotización no encontrada');
      number = q.number;
      if (q.status !== 'Pendiente') throw new BadRequestException(`No se puede editar una cotización ${q.status.toLowerCase()}`);
      const items = await this.buildItems(tx, d.items); const total = this.total(items, d.discount || 0); const cust = await this.customerData(tx, d);
      if (fmtD(parseDT(d.validUntil)) < fmtD(q.date)) throw new BadRequestException('El vencimiento no puede ser anterior a la fecha de la cotización');
      await tx.quotationItem.deleteMany({ where: { quotationId: id } });
      await tx.quotation.update({ where: { id }, data: { validUntil: parseDT(d.validUntil), ...cust, discount: d.discount || 0, total, notes: d.notes || '', conditions: d.conditions ?? q.conditions, items: { create: items } } });
    });
    if (actor) await this.audit.log({ user: actor, action: 'QUOTATION_UPDATE', module: 'quotations', entityId: id, summary: `Cotización editada: ${number}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.get(id);
  }
  async expireOverdue() { await this.prisma.quotation.updateMany({ where: { status: { in: ['Pendiente', 'Aprobada'] }, validUntil: { lt: parseDT(fmtD(new Date())) } }, data: { status: 'Vencida' } }); }
  async list() { await this.expireOverdue(); return (await this.prisma.quotation.findMany({ include: QUOTATION_INC, orderBy: { date: 'desc' } })).map(toQuotation); }
  async get(id: string) { await this.expireOverdue(); const q = await this.prisma.quotation.findUnique({ where: { id }, include: QUOTATION_INC }); if (!q) throw new NotFoundException('Cotización no encontrada'); return toQuotation(q); }
  async approve(id: string, actor?: AuthUser, req?: Request) {
    const q = await this.prisma.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Cotización no encontrada');
    if (q.status !== 'Pendiente') throw new BadRequestException(`Solo se pueden aprobar cotizaciones pendientes (estado actual: ${q.status})`);
    const approved = await this.prisma.quotation.updateMany({ where: { id, status: 'Pendiente', validUntil: { gte: parseDT(fmtD(new Date())) } }, data: { status: 'Aprobada' } });
    if (!approved.count) throw new BadRequestException('La cotización venció o cambió de estado');
    if (actor) await this.audit.log({ user: actor, action: 'QUOTATION_APPROVE', module: 'quotations', entityId: id, summary: `Cotización aprobada: ${q.number}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.get(id);
  }
  async annul(id: string, actor?: AuthUser, req?: Request) {
    const q = await this.prisma.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Cotización no encontrada');
    if (q.status === 'Convertida') throw new BadRequestException('La cotización ya fue convertida en venta');
    if (q.status === 'Anulada') throw new BadRequestException('La cotización ya está anulada');
    const cancelled = await this.prisma.quotation.updateMany({ where: { id, status: q.status, saleId: null }, data: { status: 'Anulada' } });
    if (!cancelled.count) throw new ConflictException('La cotización cambió de estado');
    if (actor) await this.audit.log({ user: actor, action: 'QUOTATION_ANNUL', module: 'quotations', entityId: id, summary: `Cotización anulada: ${q.number}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.get(id);
  }
  async convert(id: string, d: ConvertDto, actor?: AuthUser, req?: Request) {
    let number = '';
    const saleId = await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Quotation" WHERE id = ${id} FOR UPDATE`;
      const q = await tx.quotation.findUnique({ where: { id }, include: { items: { orderBy: { position: 'asc' } } } }); if (!q) throw new NotFoundException('Cotización no encontrada');
      number = q.number;
      if (q.saleId || q.status === 'Convertida') throw new ConflictException('Esta cotización ya fue convertida en venta');
      if (q.status === 'Vencida' || fmtD(q.validUntil) < fmtD(new Date())) throw new BadRequestException('La cotización está vencida');
      if (q.status !== 'Aprobada') throw new BadRequestException('Solo se puede convertir una cotización aprobada');
      let customerId = q.customerId;
      if (!customerId) customerId = (await tx.customer.create({ data: { name: q.customerName, nit: q.customerNit, phone: q.customerPhone, whatsapp: q.customerPhone, email: q.customerEmail, type: 'Persona natural' } })).id;
      const sale = await this.sales.createTx(tx, {
        customerId, type: d.type || 'Contado', warehouseId: d.warehouseId, payMethod: d.payMethod || 'Efectivo', discount: n(q.discount), notes: `Generada desde cotización ${q.number}`, paid: d.paid || 0,
        items: q.items.map((i) => ({ kind: i.kind as any, refId: (i.kind === 'unit' ? i.usedTireId : i.productId)!, qty: i.qty, price: n(i.price), discount: n(i.discount) })),
      }, { quotationId: q.id, userName: actor?.fullName });
      await tx.quotation.update({ where: { id }, data: { status: 'Convertida', saleId: sale.id, customerId } });
      return sale.id;
    });
    if (actor) await this.audit.log({ user: actor, action: 'QUOTATION_CONVERT', module: 'quotations', entityId: id, summary: `Cotización ${number} convertida en venta`, metadata: { saleId }, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return { saleId, quotation: await this.get(id) };
  }
}

@ApiTags('Cotizaciones')
@ApiBearerAuth()
@Controller('quotations')
export class QuotationsController {
  constructor(private s: QuotationsService, private settings: SettingsService) {}
  @Get('conditions') @RequirePermissions('quotations.read')
  async conditions() { return { quotationConditions: (await this.settings.get()).quotationConditions }; }
  @Get() @RequirePermissions('quotations.read') list() { return this.s.list(); }
  @Get(':id') @RequirePermissions('quotations.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('quotations.write') create(@Body() d: QuotationDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(d, actor, req); }
  @Patch(':id') @RequirePermissions('quotations.write') update(@Param('id', SafeUuidPipe) id: string, @Body() d: QuotationDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, d, actor, req); }
  @Post(':id/approve') @RequirePermissions('quotations.write') approve(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.approve(id, actor, req); }
  @Post(':id/annul') @RequirePermissions('quotations.write') annul(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.annul(id, actor, req); }
  @Post(':id/convert') @RequirePermissions('quotations.write', 'sales.write') convert(@Param('id', SafeUuidPipe) id: string, @Body() d: ConvertDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.convert(id, d, actor, req); }
}
@Module({ imports: [SalesModule, SettingsModule], controllers: [QuotationsController], providers: [QuotationsService], exports: [QuotationsService] })
export class QuotationsModule {}
