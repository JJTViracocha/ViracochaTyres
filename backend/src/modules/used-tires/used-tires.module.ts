import { validatePhotos } from '../../common/photos';
import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { TIRE_INC, toTire } from '../../common/mappers';
import { logMovement, resolveLocation } from '../../common/stock';
import { nextNumber, pad, parseDT } from '../../common/util';
import { tireImage } from '../../common/seed-photos';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export const TIRE_STATUS = ['Disponible', 'Reservada', 'Vendida', 'En revisión', 'Dañada', 'Retirada del inventario'];
const COND: Record<string, any> = {
  Excelente: { treadCondition: 'Banda uniforme, dibujo profundo', sidewallLeft: 'Bueno', sidewallRight: 'Bueno', beads: 'Buen estado', cuts: 'Ninguno', cracks: 'Ninguna', irregularWear: 'Ninguno', deformations: 'Ninguna', repairs: 'Sin reparaciones' },
  Bueno: { treadCondition: 'Desgaste parejo', sidewallLeft: 'Bueno', sidewallRight: 'Bueno', beads: 'Buen estado', cuts: 'Ninguno', cracks: 'Leves en lateral', irregularWear: 'Ninguno', deformations: 'Ninguna', repairs: 'Sin reparaciones' },
  Regular: { treadCondition: 'Desgaste moderado', sidewallLeft: 'Regular', sidewallRight: 'Bueno', beads: 'Buen estado', cuts: 'Superficiales', cracks: 'Leves', irregularWear: 'Leve en hombro', deformations: 'Ninguna', repairs: 'Un ponchillo en banda' },
  Malo: { treadCondition: 'Desgaste avanzado', sidewallLeft: 'Regular', sidewallRight: 'Malo', beads: 'Con marcas', cuts: 'Moderados', cracks: 'Visibles', irregularWear: 'Notorio', deformations: 'Leve abultamiento', repairs: 'Dos reparaciones' },
};
export class UsedTireDto {
  @IsString() @MinLength(1) brand: string;
  @IsString() @MinLength(1) model: string;
  @IsString() @MinLength(1) size: string;
  @IsOptional() @IsString() construction?: string;
  @IsOptional() @IsString() application?: string;
  @IsInt() @Min(0) treadMm: number;
  @IsOptional() @IsIn(['Excelente', 'Bueno', 'Regular', 'Malo']) overall?: string;
  @IsOptional() @IsString() treadCondition?: string;
  @IsOptional() @IsString() sidewallLeft?: string;
  @IsOptional() @IsString() sidewallRight?: string;
  @IsOptional() @IsString() beads?: string;
  @IsOptional() @IsString() cuts?: string;
  @IsOptional() @IsString() cracks?: string;
  @IsOptional() @IsString() irregularWear?: string;
  @IsOptional() @IsString() deformations?: string;
  @IsOptional() @IsString() repairs?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() photos?: string[];
  @IsNumber() @Min(0) purchasePrice: number;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsString() origin?: string;
  @IsOptional() @IsString() acquiredAt?: string;
  @IsOptional() @IsString() warehouseId?: string;
  @IsOptional() @IsString() locationId?: string;
  @IsOptional() @IsIn(TIRE_STATUS) status?: string;
  @IsOptional() @IsBoolean() published?: boolean;
}
export class UpdateUsedTireDto {
  @IsOptional() @IsString() brand?: string; @IsOptional() @IsString() model?: string; @IsOptional() @IsString() size?: string; @IsOptional() @IsString() construction?: string; @IsOptional() @IsString() application?: string;
  @IsOptional() @IsInt() @Min(0) treadMm?: number; @IsOptional() @IsIn(['Excelente', 'Bueno', 'Regular', 'Malo']) overall?: string;
  @IsOptional() @IsString() treadCondition?: string; @IsOptional() @IsString() sidewallLeft?: string; @IsOptional() @IsString() sidewallRight?: string; @IsOptional() @IsString() beads?: string; @IsOptional() @IsString() cuts?: string;
  @IsOptional() @IsString() cracks?: string; @IsOptional() @IsString() irregularWear?: string; @IsOptional() @IsString() deformations?: string; @IsOptional() @IsString() repairs?: string; @IsOptional() @IsString() notes?: string;
  @IsOptional() photos?: string[]; @IsOptional() @IsNumber() @Min(0) purchasePrice?: number; @IsOptional() @IsNumber() @Min(0) price?: number; @IsOptional() @IsString() supplierId?: string; @IsOptional() @IsString() origin?: string;
  @IsOptional() @IsString() acquiredAt?: string; @IsOptional() @IsString() warehouseId?: string; @IsOptional() @IsString() locationId?: string; @IsOptional() @IsIn(TIRE_STATUS) status?: string; @IsOptional() @IsBoolean() published?: boolean; @IsOptional() @IsBoolean() active?: boolean;
}

/** Crea una llanta usada individual con código único VT-LLU-xxxxx (usable desde compras y desde el alta manual). */
export async function createUsedTireTx(tx: Tx, d: UsedTireDto & { purchaseId?: string; date?: Date; userName?: string }, reason = 'Registro de llanta') {
  validatePhotos(d.photos);
  if (d.status === 'Vendida' || d.status === 'Reservada')
    throw new BadRequestException('Use ventas o reservas para asignar ese estado');
  const warehouseId = d.warehouseId || (await tx.warehouse.findFirst({ where: { active: true }, orderBy: { code: 'asc' } }))?.id;
  if (!warehouseId) throw new BadRequestException('No hay depósitos activos');
  const locationId = await resolveLocation(tx, warehouseId, d.locationId);
  const num = await nextNumber(tx, 'usedTire');
  const code = 'VT-LLU-' + pad(num, 5);
  const overall = d.overall || 'Bueno'; const label = `${d.brand} ${d.model} ${d.size}`;
  const status = d.status || 'Disponible';
  const t = await tx.usedTire.create({
    data: {
      code, brand: d.brand, model: d.model, size: d.size, construction: d.construction || 'Radial', application: d.application || 'Mixta', treadMm: d.treadMm, overall, ...COND[overall],
      ...Object.fromEntries(['treadCondition', 'sidewallLeft', 'sidewallRight', 'beads', 'cuts', 'cracks', 'irregularWear', 'deformations', 'repairs'].filter((k) => (d as any)[k] !== undefined).map((k) => [k, (d as any)[k]])),
      notes: d.notes || '', photos: d.photos?.length ? d.photos : [tireImage('usada', label, 0, d.treadMm), tireImage('usada', label, 1, d.treadMm), tireImage('usada', label, 2, d.treadMm)],
      purchasePrice: d.purchasePrice, price: d.price, supplierId: d.supplierId || null, purchaseId: d.purchaseId || null, origin: d.origin || '', acquiredAt: parseDT(d.acquiredAt), warehouseId, locationId,
      status, published: d.published ?? true,
    },
  });
  await logMovement(tx, { type: status === 'Disponible' ? 'Entrada' : 'Ajuste', usedTireId: t.id, itemCode: code, itemName: label, qty: 1, reason, doc: d.purchaseId ? '' : 'ALTA-MANUAL', date: d.date, warehouseId, locationId, user: d.userName });
  return t;
}

@Injectable()
export class UsedTiresService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async list() { return (await this.prisma.usedTire.findMany({ include: TIRE_INC, orderBy: { code: 'asc' } })).map(toTire); }
  async get(id: string) { const t = await this.prisma.usedTire.findUnique({ where: { id }, include: TIRE_INC }); if (!t) throw new NotFoundException('Llanta no encontrada'); return toTire(t); }

  async create(dto: UsedTireDto, actor?: AuthUser, req?: Request) {
    const t = await this.prisma.run((tx) => createUsedTireTx(tx, { ...dto, userName: actor?.fullName }, 'Alta manual de llanta usada'));
    if (actor) {
      await this.audit.log({
        user: actor, action: 'USED_TIRE_CREATE', module: 'used_tires', entityId: t.id,
        summary: `Llanta usada registrada: ${t.code} (${dto.brand} ${dto.model} ${dto.size})`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(t.id);
  }

  async update(id: string, dto: UpdateUsedTireDto, actor?: AuthUser, req?: Request) {
    let code = '';
    await this.prisma.run(async (tx) => {
      const t = await tx.usedTire.findUnique({ where: { id } }); if (!t) throw new NotFoundException('Llanta no encontrada');
      code = t.code;
      validatePhotos(dto.photos, t.photos);
      if (dto.active === false && t.status === 'Reservada')
        throw new BadRequestException('No se puede desactivar una llanta reservada');
      if (dto.status && dto.status !== t.status) this.checkManualStatus(t.status, dto.status);
      const data: any = { ...dto, acquiredAt: dto.acquiredAt ? parseDT(dto.acquiredAt) : undefined, supplierId: dto.supplierId === '' ? null : dto.supplierId };
      if (dto.locationId || dto.warehouseId) {
        if (['Vendida', 'Reservada'].includes(t.status)) throw new BadRequestException('Use una transferencia para mover una llanta reservada o vendida');
        const wh = dto.warehouseId || t.warehouseId; data.warehouseId = wh; data.locationId = await resolveLocation(tx, wh, dto.locationId && (dto.warehouseId || wh) ? dto.locationId : undefined);
      }
      const changed = await tx.usedTire.updateMany({ where: { id, status: t.status, warehouseId: t.warehouseId, locationId: t.locationId, active: t.active }, data });
      if (!changed.count) throw new BadRequestException('La llanta cambió. Actualice la página');
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'USED_TIRE_UPDATE', module: 'used_tires', entityId: id,
        summary: `Llanta usada actualizada: ${code}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(id);
  }

  private checkManualStatus(from: string, to: string) {
    if (from === 'Vendida' || from === 'Reservada') throw new BadRequestException(`La llanta está ${from.toLowerCase()}; use ventas o reservas para modificarla`);
    if (to === 'Vendida' || to === 'Reservada') throw new BadRequestException('El estado Vendida/Reservada solo se asigna mediante ventas o reservas');
  }

  async setStatus(id: string, status: string, actor?: AuthUser, req?: Request) {
    if (!TIRE_STATUS.includes(status)) throw new BadRequestException('Estado no válido');
    let code = '';
    await this.prisma.run(async (tx) => {
      const t = await tx.usedTire.findUnique({ where: { id } }); if (!t) throw new NotFoundException('Llanta no encontrada');
      code = t.code;
      this.checkManualStatus(t.status, status);
      const changed = await tx.usedTire.updateMany({ where: { id, status: t.status, warehouseId: t.warehouseId, locationId: t.locationId, active: t.active }, data: { status } });
      if (!changed.count) throw new BadRequestException('La llanta cambió. Actualice la página');
      await logMovement(tx, { type: 'Ajuste', usedTireId: id, itemCode: t.code, itemName: `${t.brand} ${t.model} ${t.size}`, qty: 1, reason: `Cambio de estado: ${t.status} → ${status}`, warehouseId: t.warehouseId, locationId: t.locationId, user: actor?.fullName });
    });
    if (actor) {
      await this.audit.log({
        user: actor, action: 'USED_TIRE_STATUS', module: 'used_tires', entityId: id,
        summary: `Estado de llanta usada ${code} cambiado a ${status}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(id);
  }

  async setActive(id: string, active: boolean, actor?: AuthUser, req?: Request) {
    const t = await this.prisma.usedTire.findUnique({ where: { id } }); if (!t) throw new NotFoundException('Llanta no encontrada');
    if (!active && ['Reservada'].includes(t.status)) throw new BadRequestException('No se puede desactivar una llanta reservada');
    const changed = await this.prisma.usedTire.updateMany({ where: { id, status: t.status, warehouseId: t.warehouseId, locationId: t.locationId, active: t.active }, data: { active } });
    if (!changed.count) throw new BadRequestException('La llanta cambió. Actualice la página');
    if (actor) {
      await this.audit.log({
        user: actor, action: active ? 'USED_TIRE_RESTORE' : 'USED_TIRE_DEACTIVATE', module: 'used_tires', entityId: id,
        summary: `Llanta usada ${t.code} ${active ? 'reactivada' : 'desactivada'}`,
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get(id);
  }
}

@ApiTags('Llantas usadas')
@ApiBearerAuth()
@Controller('used-tires')
export class UsedTiresController {
  constructor(private s: UsedTiresService) {}
  @Get() @RequirePermissions('used_tires.read') list() { return this.s.list(); }
  @Get(':id') @RequirePermissions('used_tires.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('used_tires.write') create(@Body() dto: UsedTireDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(dto, actor, req); }
  @Patch(':id') @RequirePermissions('used_tires.write') update(@Param('id', SafeUuidPipe) id: string, @Body() dto: UpdateUsedTireDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, dto, actor, req); }
  @Patch(':id/status') @RequirePermissions('used_tires.write') status(@Param('id', SafeUuidPipe) id: string, @Body() b: { status: string }, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setStatus(id, b.status, actor, req); }
  @Delete(':id') @RequirePermissions('used_tires.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setActive(id, false, actor, req); }
  @Post(':id/restore') @RequirePermissions('used_tires.write') restore(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setActive(id, true, actor, req); }
}
@Module({ controllers: [UsedTiresController], providers: [UsedTiresService], exports: [UsedTiresService] })
export class UsedTiresModule {}
