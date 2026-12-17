import { BadRequestException, Body, Controller, Get, Injectable, Module, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { locLabel, locPath, toMovement } from '../../common/mappers';
import { addStock, logMovement, resolveLocation, takeStock } from '../../common/stock';
import { nextNumber, pad, parseDT } from '../../common/util';
import { extractClientIp, extractUserAgent } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class AdjustDto {
  @IsString() productId: string; @IsString() warehouseId: string; @IsOptional() @IsString() locationId?: string;
  @IsIn(['Entrada', 'Salida']) type: 'Entrada' | 'Salida'; @IsInt() @Min(1) qty: number; @IsOptional() @IsString() reason?: string;
}
export class TransferDto {
  @IsString() fromWarehouseId: string; @IsString() toWarehouseId: string; @IsOptional() @IsString() fromLocationId?: string; @IsOptional() @IsString() toLocationId?: string;
  @IsOptional() @IsString() productId?: string; @IsOptional() @IsString() usedTireId?: string; @IsOptional() @IsInt() @Min(1) qty?: number; @IsOptional() @IsString() notes?: string; @IsOptional() @IsString() date?: string;
}

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async stock(q: { warehouseId?: string; sectorId?: string; locationId?: string }) {
    const locWhere: any = { ...(q.warehouseId ? { warehouseId: q.warehouseId } : {}), ...(q.locationId ? { locationId: q.locationId } : {}), ...(q.sectorId ? { location: { sectorId: q.sectorId } } : {}) };
    const [levels, products, tires] = await Promise.all([
      this.prisma.stockLevel.findMany({ where: locWhere, include: { product: { include: { category: true, brand: true } }, location: { include: { sector: { include: { warehouse: true } } } } } }),
      this.prisma.product.findMany({ where: { active: true }, include: { category: true, brand: true, stock: true } }),
      this.prisma.usedTire.findMany({ where: { active: true, status: { not: 'Vendida' }, ...locWhere }, include: { location: { include: { sector: { include: { warehouse: true } } } } } }),
    ]);
    const totals = new Map(products.map((p) => [p.id, p.stock.reduce((a, s) => a + s.available, 0)]));
    const state = (id: string, min: number) => { const t = totals.get(id) || 0; return t === 0 ? 'Agotado' : t <= min ? 'Pocas unidades' : 'Disponible'; };
    const rows: any[] = levels.filter((l) => l.product.active && (l.available > 0 || l.reserved > 0)).map((l) => ({
      key: 'p:' + l.id, kind: 'product', productId: l.productId, code: l.product.code, name: l.product.name, category: l.product.category.name, brand: l.product.brand.name, size: l.product.size,
      warehouseId: l.warehouseId, warehouse: l.location.sector.warehouse.name, sectorId: l.location.sectorId, sector: l.location.sector.code, locationId: l.locationId, location: locLabel(l.location), path: locPath(l.location),
      available: l.available, reserved: l.reserved, total: l.available + l.reserved, minStock: l.product.minStock, state: state(l.productId, l.product.minStock),
    }));
    if (!q.warehouseId && !q.sectorId && !q.locationId) {
      const withRows = new Set(rows.map((r) => r.productId));
      for (const p of products) if (!withRows.has(p.id)) rows.push({ key: 'p0:' + p.id, kind: 'product', productId: p.id, code: p.code, name: p.name, category: p.category.name, brand: p.brand.name, size: p.size, warehouseId: '', warehouse: '—', sectorId: '', sector: '—', locationId: '', location: '—', path: '', available: 0, reserved: 0, total: 0, minStock: p.minStock, state: 'Agotado' });
    }
    for (const t of tires) rows.push({
      key: 'u:' + t.id, kind: 'unit', usedTireId: t.id, code: t.code, name: `${t.brand} ${t.model}`, category: 'Llanta usada', brand: t.brand, size: t.size, warehouseId: t.warehouseId, warehouse: t.location.sector.warehouse.name,
      sectorId: t.location.sectorId, sector: t.location.sector.code, locationId: t.locationId, location: locLabel(t.location), path: locPath(t.location), available: t.status === 'Disponible' ? 1 : 0, reserved: t.status === 'Reservada' ? 1 : 0, total: 1, minStock: 0, state: t.status,
    });
    return rows;
  }

  async summary() {
    const rows = await this.stock({});
    const by = new Map<string, any>();
    for (const r of rows) { if (!r.warehouseId) continue; const w = by.get(r.warehouseId) || { warehouseId: r.warehouseId, warehouse: r.warehouse, units: 0, reserved: 0, usedTires: 0, products: new Set() }; w.units += r.kind === 'product' ? r.available : 0; w.reserved += r.reserved; if (r.kind === 'unit') w.usedTires += 1; else w.products.add(r.productId); by.set(r.warehouseId, w); }
    return [...by.values()].map((w) => ({ ...w, products: w.products.size }));
  }

  async movements(q: { productId?: string; warehouseId?: string }) {
    return (await this.prisma.inventoryMovement.findMany({ where: { ...(q.productId ? { productId: q.productId } : {}), ...(q.warehouseId ? { warehouseId: q.warehouseId } : {}) }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] })).map(toMovement);
  }

  async adjust(dto: AdjustDto, actor?: AuthUser, req?: Request) {
    let prodCode = '';
    await this.prisma.run(async (tx) => {
      const p = await tx.product.findUnique({ where: { id: dto.productId } }); if (!p) throw new BadRequestException('Producto no encontrado');
      prodCode = p.code;
      if (dto.type === 'Entrada') {
        const loc = await resolveLocation(tx, dto.warehouseId, dto.locationId); await addStock(tx, p.id, dto.warehouseId, loc, dto.qty);
        await logMovement(tx, { type: 'Entrada', productId: p.id, itemCode: p.code, itemName: p.name, qty: dto.qty, reason: dto.reason || 'Ajuste manual', doc: 'AJ-MAN', warehouseId: dto.warehouseId, locationId: loc, user: actor?.fullName });
      } else {
        const alloc = await takeStock(tx, p.id, dto.warehouseId, dto.qty, p.name, dto.locationId || undefined);
        for (const a of alloc) await logMovement(tx, { type: 'Salida', productId: p.id, itemCode: p.code, itemName: p.name, qty: a.qty, reason: dto.reason || 'Ajuste manual', doc: 'AJ-MAN', warehouseId: dto.warehouseId, locationId: a.locationId, user: actor?.fullName });
      }
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'INVENTORY_ADJUST', module: 'inventory', entityId: dto.productId,
        summary: `Ajuste de inventario (${dto.type}) ${prodCode}: ${dto.qty} u. — ${dto.reason || 'Ajuste manual'}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return { ok: true };
  }

  private async mapTransfers() {
    const [rows, whs, locs] = await Promise.all([this.prisma.transfer.findMany({ orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] }), this.prisma.warehouse.findMany(), this.prisma.location.findMany({ include: { sector: true } })]);
    const w = new Map(whs.map((x) => [x.id, x.name])); const l = new Map(locs.map((x) => [x.id, `${x.sector.code}-${x.code}`]));
    return rows.map((t) => ({ id: t.id, number: t.number, date: t.date.toISOString(), fromWarehouseId: t.fromWarehouseId, fromWarehouse: w.get(t.fromWarehouseId) || '', toWarehouseId: t.toWarehouseId, toWarehouse: w.get(t.toWarehouseId) || '', fromLocation: t.fromLocationId ? l.get(t.fromLocationId) : '', toLocation: l.get(t.toLocationId) || '', productId: t.productId, usedTireId: t.usedTireId, itemCode: t.itemCode, itemName: t.itemName, qty: t.qty, notes: t.notes }));
  }

  /** Transfiere stock (productos) o una unidad física (llanta usada) entre depósitos. No duplica stock. */
  async transfer(dto: TransferDto, actor?: AuthUser, req?: Request) {
    if (dto.fromWarehouseId === dto.toWarehouseId) throw new BadRequestException('El depósito de origen y destino deben ser distintos');
    if (!dto.productId === !dto.usedTireId) throw new BadRequestException('Indique un producto o una llanta usada (solo uno)');
    let trfNum = '';
    const id = await this.prisma.run(async (tx) => {
      const [from, to] = await Promise.all([tx.warehouse.findUnique({ where: { id: dto.fromWarehouseId } }), tx.warehouse.findUnique({ where: { id: dto.toWarehouseId } })]);
      if (!from || !to || !to.active) throw new BadRequestException('Depósito no válido');
      const date = parseDT(dto.date); const toLoc = await resolveLocation(tx, to.id, dto.toLocationId);
      const num = 'TRF-' + pad(await nextNumber(tx, 'transfer'), 6);
      trfNum = num;
      let itemCode = '', itemName = '', qty = 1;
      if (dto.usedTireId) {
        const t = await tx.usedTire.findUnique({ where: { id: dto.usedTireId } }); if (!t) throw new BadRequestException('Llanta no encontrada');
        if (t.warehouseId !== from.id) throw new BadRequestException(`La llanta ${t.code} no está en el depósito de origen`);
        if (!['Disponible', 'En revisión'].includes(t.status)) throw new BadRequestException(`La llanta ${t.code} no puede transferirse (${t.status})`);
        const res = await tx.usedTire.updateMany({ where: { id: t.id, warehouseId: from.id, status: t.status }, data: { warehouseId: to.id, locationId: toLoc } });
        if (res.count !== 1) throw new BadRequestException('La llanta cambió durante la operación; intente nuevamente');
        itemCode = t.code; itemName = `${t.brand} ${t.model} ${t.size}`;
        await logMovement(tx, { type: 'Transferencia', usedTireId: t.id, itemCode, itemName, qty: 1, reason: `Salida a ${to.name}`, doc: num, date, warehouseId: from.id, locationId: t.locationId, user: actor?.fullName });
        await logMovement(tx, { type: 'Transferencia', usedTireId: t.id, itemCode, itemName, qty: 1, reason: `Entrada desde ${from.name}`, doc: num, date, warehouseId: to.id, locationId: toLoc, user: actor?.fullName });
      } else {
        qty = dto.qty || 0; if (qty < 1) throw new BadRequestException('Indique la cantidad a transferir');
        const p = await tx.product.findUnique({ where: { id: dto.productId! } }); if (!p) throw new BadRequestException('Producto no encontrado');
        const alloc = await takeStock(tx, p.id, from.id, qty, p.name, dto.fromLocationId || undefined);
        await addStock(tx, p.id, to.id, toLoc, qty);
        itemCode = p.code; itemName = p.name;
        for (const a of alloc) await logMovement(tx, { type: 'Transferencia', productId: p.id, itemCode, itemName, qty: a.qty, reason: `Salida a ${to.name}`, doc: num, date, warehouseId: from.id, locationId: a.locationId, user: actor?.fullName });
        await logMovement(tx, { type: 'Transferencia', productId: p.id, itemCode, itemName, qty, reason: `Entrada desde ${from.name}`, doc: num, date, warehouseId: to.id, locationId: toLoc, user: actor?.fullName });
      }
      const t = await tx.transfer.create({ data: { number: num, date, fromWarehouseId: from.id, toWarehouseId: to.id, fromLocationId: dto.fromLocationId || null, toLocationId: toLoc, productId: dto.productId || null, usedTireId: dto.usedTireId || null, itemCode, itemName, qty, notes: dto.notes || '' } });
      return t.id;
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'INVENTORY_TRANSFER', module: 'inventory', entityId: id,
        summary: `Transferencia registrada: ${trfNum}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return { id };
  }

  async listTransfers() { return this.mapTransfers(); }
}

@ApiTags('Inventario')
@ApiBearerAuth()
@Controller()
export class InventoryController {
  constructor(private s: InventoryService) {}
  @Get('inventory/stock') @RequirePermissions('inventory.read') stock(@Query() q: any) { return this.s.stock(q); }
  @Get('inventory/summary') @RequirePermissions('inventory.read') summary() { return this.s.summary(); }
  @Get('inventory/movements') @RequirePermissions('inventory.read') movements(@Query() q: any) { return this.s.movements(q); }
  @Post('inventory/adjust') @RequirePermissions('inventory.adjust') adjust(@Body() d: AdjustDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.adjust(d, actor, req); }
  @Get('transfers') @RequirePermissions('inventory.read') transfers() { return this.s.listTransfers(); }
  @Post('transfers') @RequirePermissions('inventory.transfer') transfer(@Body() d: TransferDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.transfer(d, actor, req); }
}
@Module({ controllers: [InventoryController], providers: [InventoryService], exports: [InventoryService] })
export class InventoryModule {}
