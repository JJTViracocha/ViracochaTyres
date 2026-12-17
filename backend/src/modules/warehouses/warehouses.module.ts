import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { WAREHOUSE_INC, locLabel, locPath, toWarehouse } from '../../common/mappers';
import { nextNumber, pad } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class WarehouseDto {
  @IsOptional() @IsString() code?: string;
  @IsString() @MinLength(3) name: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class SectorDto { @IsString() @MinLength(1) code: string; @IsOptional() @IsString() name?: string; @IsOptional() @IsString() notes?: string; @IsOptional() @IsBoolean() active?: boolean }
export class LocationDto { @IsString() @MinLength(1) code: string; @IsOptional() @IsString() row?: string; @IsOptional() @IsString() position?: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsBoolean() active?: boolean }

@Injectable()
export class WarehousesService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  async list() { return (await this.prisma.warehouse.findMany({ include: WAREHOUSE_INC, orderBy: { code: 'asc' } })).map(toWarehouse); }
  async get(id: string) { const w = await this.prisma.warehouse.findUnique({ where: { id }, include: WAREHOUSE_INC }); if (!w) throw new NotFoundException('Depósito no encontrado'); return toWarehouse(w); }
  async locations() {
    const rows = await this.prisma.location.findMany({ include: { sector: { include: { warehouse: true } } }, orderBy: [{ sector: { warehouse: { code: 'asc' } } }, { sector: { code: 'asc' } }, { code: 'asc' }] });
    return rows.map((l) => ({ id: l.id, label: locLabel(l), path: locPath(l), warehouseId: l.sector.warehouseId, warehouse: l.sector.warehouse.name, sectorId: l.sectorId, sector: l.sector.code, active: l.active && l.sector.active && l.sector.warehouse.active }));
  }
  async create(dto: WarehouseDto, actor?: AuthUser, req?: Request) {
    const id = await this.prisma.run(async (tx) => {
      let code = dto.code?.trim() || '';
      if (code) { if (await tx.warehouse.findUnique({ where: { code } })) throw new ConflictException('Ya existe un depósito con ese código'); }
      else do { code = 'DEP-' + pad(await nextNumber(tx, 'warehouse'), 2); } while (await tx.warehouse.findUnique({ where: { code } }));
      const w = await tx.warehouse.create({ data: { code, name: dto.name, address: dto.address || '', description: dto.description || '', notes: dto.notes || '', active: dto.active ?? true } });
      const s = await tx.sector.create({ data: { warehouseId: w.id, code: 'A', name: 'Sector A' } });
      await tx.location.create({ data: { sectorId: s.id, code: '1' } });
      return w.id;
    });
    if (actor) {
      await this.audit.log({ user: actor, action: 'WAREHOUSE_CREATE', module: 'warehouses', entityId: id, summary: `Depósito creado: ${dto.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    }
    return this.get(id);
  }
  async update(id: string, dto: Partial<WarehouseDto>, actor?: AuthUser, req?: Request) {
    if (dto.active === false) await this.assertNoStock({ warehouseId: id });
    const { code, ...rest } = dto;
    await this.prisma.warehouse.update({ where: { id }, data: { ...rest, ...(code ? { code } : {}) } }).catch(() => { throw new NotFoundException('Depósito no encontrado'); });
    if (actor) {
      await this.audit.log({ user: actor, action: dto.active === false ? 'WAREHOUSE_DEACTIVATE' : 'WAREHOUSE_UPDATE', module: 'warehouses', entityId: id, summary: `Depósito actualizado (${id})`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    }
    return this.get(id);
  }
  private async assertNoStock(w: { warehouseId?: string; locationId?: string }) {
    const lv = await this.prisma.stockLevel.aggregate({ where: { ...(w.warehouseId ? { warehouseId: w.warehouseId } : {}), ...(w.locationId ? { locationId: w.locationId } : {}) }, _sum: { available: true, reserved: true } });
    const tires = await this.prisma.usedTire.count({ where: { ...(w.warehouseId ? { warehouseId: w.warehouseId } : {}), ...(w.locationId ? { locationId: w.locationId } : {}), status: { in: ['Disponible', 'Reservada', 'En revisión'] } } });
    if ((lv._sum.available || 0) + (lv._sum.reserved || 0) + tires > 0) throw new BadRequestException('No se puede desactivar: existen productos o llantas almacenadas. Transfiéralos primero.');
  }
  async addSector(warehouseId: string, dto: SectorDto) {
    if (!(await this.prisma.warehouse.findUnique({ where: { id: warehouseId } }))) throw new NotFoundException('Depósito no encontrado');
    const code = dto.code.trim().toUpperCase();
    if (await this.prisma.sector.findUnique({ where: { warehouseId_code: { warehouseId, code } } })) throw new ConflictException('El sector ya existe en este depósito');
    await this.prisma.sector.create({ data: { warehouseId, code, name: dto.name || `Sector ${code}`, notes: dto.notes || '' } });
    return this.get(warehouseId);
  }
  async updateSector(id: string, dto: Partial<SectorDto>) {
    const s = await this.prisma.sector.findUnique({ where: { id }, include: { locations: true } }); if (!s) throw new NotFoundException('Sector no encontrado');
    if (dto.active === false) for (const l of s.locations) await this.assertNoStock({ locationId: l.id });
    await this.prisma.sector.update({ where: { id }, data: { name: dto.name, notes: dto.notes, active: dto.active } });
    return this.get(s.warehouseId);
  }
  async addLocation(sectorId: string, dto: LocationDto) {
    const s = await this.prisma.sector.findUnique({ where: { id: sectorId } }); if (!s) throw new NotFoundException('Sector no encontrado');
    const code = dto.code.trim();
    if (await this.prisma.location.findUnique({ where: { sectorId_code: { sectorId, code } } })) throw new ConflictException('La ubicación ya existe en este sector');
    await this.prisma.location.create({ data: { sectorId, code, row: dto.row || '', position: dto.position || '', description: dto.description || '' } });
    return this.get(s.warehouseId);
  }
  async updateLocation(id: string, dto: Partial<LocationDto>) {
    const l = await this.prisma.location.findUnique({ where: { id }, include: { sector: true } }); if (!l) throw new NotFoundException('Ubicación no encontrada');
    if (dto.active === false) await this.assertNoStock({ locationId: id });
    await this.prisma.location.update({ where: { id }, data: { row: dto.row, position: dto.position, description: dto.description, active: dto.active } });
    return this.get(l.sector.warehouseId);
  }
}

@ApiTags('Depósitos')
@ApiBearerAuth()
@Controller()
export class WarehousesController {
  constructor(private s: WarehousesService) {}
  @Get('warehouses') @RequirePermissions('warehouses.read') list() { return this.s.list(); }
  @Get('warehouses/:id') @RequirePermissions('warehouses.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post('warehouses') @RequirePermissions('warehouses.write') create(@Body() d: WarehouseDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(d, actor, req); }
  @Patch('warehouses/:id') @RequirePermissions('warehouses.write') update(@Param('id', SafeUuidPipe) id: string, @Body() d: WarehouseDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, d, actor, req); }
  @Delete('warehouses/:id') @RequirePermissions('warehouses.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, { active: false }, actor, req); }
  @Post('warehouses/:id/restore') @RequirePermissions('warehouses.write') restore(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, { active: true }, actor, req); }
  @Post('warehouses/:id/sectors') @RequirePermissions('warehouses.write') addSector(@Param('id', SafeUuidPipe) id: string, @Body() d: SectorDto) { return this.s.addSector(id, d); }
  @Patch('sectors/:id') @RequirePermissions('warehouses.write') updateSector(@Param('id', SafeUuidPipe) id: string, @Body() d: SectorDto) { return this.s.updateSector(id, d); }
  @Post('sectors/:id/locations') @RequirePermissions('warehouses.write') addLocation(@Param('id', SafeUuidPipe) id: string, @Body() d: LocationDto) { return this.s.addLocation(id, d); }
  @Patch('locations/:id') @RequirePermissions('warehouses.write') updateLocation(@Param('id', SafeUuidPipe) id: string, @Body() d: LocationDto) { return this.s.updateLocation(id, d); }
  @Get('locations') @RequirePermissions('warehouses.read') locations() { return this.s.locations(); }
}
@Module({ controllers: [WarehousesController], providers: [WarehousesService], exports: [WarehousesService] })
export class WarehousesModule {}
