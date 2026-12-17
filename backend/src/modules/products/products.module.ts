import { validatePhotos } from '../../common/photos';
import { Transform } from 'class-transformer';
import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { PRODUCT_INC, toProduct } from '../../common/mappers';
import { productPhotos } from '../../common/seed-photos';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class ProductDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(3) code: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(2) name: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(1) category: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(1) brand: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() size?: string;
  @IsOptional() @IsString() description?: string;
  @IsNumber() @Min(0) cost: number;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsInt() @Min(0) minStock?: number;
  @IsOptional() @IsString() construction?: string;
  @IsOptional() @IsString() application?: string;
  @IsOptional() @IsString() loadIndex?: string;
  @IsOptional() @IsString() speedIndex?: string;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() published?: boolean;
  @IsOptional() @IsArray() photos?: string[];
}
export class UpdateProductDto {
  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(3) code?: string;
  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(2) name?: string;
  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(1) category?: string;
  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(1) brand?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() size?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber() @Min(0) cost?: number;
  @IsOptional() @IsNumber() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(0) minStock?: number;
  @IsOptional() @IsString() construction?: string;
  @IsOptional() @IsString() application?: string;
  @IsOptional() @IsString() loadIndex?: string;
  @IsOptional() @IsString() speedIndex?: string;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() published?: boolean;
  @IsOptional() @IsArray() photos?: string[];
}

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private async catBrand(tx: Tx | PrismaService, category?: string, brand?: string) {
    const out: any = {};
    if (category) out.categoryId = (await tx.category.upsert({ where: { name: category }, create: { name: category }, update: {} })).id;
    if (brand) out.brandId = (await tx.brand.upsert({ where: { name: brand }, create: { name: brand }, update: {} })).id;
    return out;
  }

  async list(q: { search?: string; category?: string; active?: string }) {
    const rows = await this.prisma.product.findMany({
      where: {
        ...(q.category ? { category: { name: q.category } } : {}),
        ...(q.active ? { active: q.active === 'true' } : {}),
        ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' } }, { code: { contains: q.search, mode: 'insensitive' } }] } : {}),
      },
      include: PRODUCT_INC,
      orderBy: { code: 'asc' },
    });
    return rows.map(toProduct);
  }

  async get(id: string) {
    const p = await this.prisma.product.findUnique({ where: { id }, include: PRODUCT_INC });
    if (!p) throw new NotFoundException('Producto no encontrado');
    return toProduct(p);
  }

  async create(dto: ProductDto, actor?: AuthUser, req?: Request) {
    if (dto.price < dto.cost) throw new BadRequestException('El precio sugerido no puede ser menor al costo');
    validatePhotos(dto.photos);
    const exists = await this.prisma.product.findUnique({ where: { code: dto.code } });
    if (exists) throw new ConflictException('Ya existe un producto con ese código');
    const ids = await this.catBrand(this.prisma, dto.category, dto.brand);
    const photos = dto.photos?.length ? dto.photos : productPhotos({ category: dto.category, name: dto.name, brand: dto.brand, model: dto.model || '' });
    const { category, brand, ...rest } = dto;
    const p = await this.prisma.product.create({ data: { ...rest, ...ids, photos, supplierId: dto.supplierId || null }, include: PRODUCT_INC });
    if (actor) {
      await this.audit.log({
        user: actor,
        action: 'PRODUCT_CREATE',
        module: 'products',
        entityId: p.id,
        summary: `Producto creado: ${p.code} · ${p.name}`,
        metadata: { code: p.code, price: Number(p.price), cost: Number(p.cost) },
        ipAddress: req ? extractClientIp(req) : '',
        userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toProduct(p);
  }

  async update(id: string, dto: UpdateProductDto, actor?: AuthUser, req?: Request) {
    const cur = await this.prisma.product.findUnique({ where: { id } });
    if (!cur) throw new NotFoundException('Producto no encontrado');
    validatePhotos(dto.photos, cur.photos);
    if ((dto.price !== undefined || dto.cost !== undefined) && (dto.price ?? Number(cur.price)) < (dto.cost ?? Number(cur.cost)))
      throw new BadRequestException('El precio sugerido no puede ser menor al costo');
    if (dto.code && dto.code !== cur.code && (await this.prisma.product.findUnique({ where: { code: dto.code } }))) {
      throw new ConflictException('Ya existe un producto con ese código');
    }
    const ids = await this.catBrand(this.prisma, dto.category, dto.brand);
    const { category, brand, ...rest } = dto;
    const p = await this.prisma.product.update({
      where: { id },
      data: { ...rest, ...ids, ...(dto.supplierId !== undefined ? { supplierId: dto.supplierId || null } : {}) },
      include: PRODUCT_INC,
    });
    if (actor) {
      await this.audit.log({
        user: actor,
        action: 'PRODUCT_UPDATE',
        module: 'products',
        entityId: p.id,
        summary: `Producto actualizado: ${p.code} · ${p.name}`,
        metadata: { code: p.code, price: Number(p.price), active: p.active, published: p.published },
        ipAddress: req ? extractClientIp(req) : '',
        userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toProduct(p);
  }

  /** Eliminación lógica: conserva ventas, compras y movimientos. */
  async setActive(id: string, active: boolean, actor?: AuthUser, req?: Request) {
    const p = await this.prisma.product.update({ where: { id }, data: { active }, include: PRODUCT_INC }).catch(() => {
      throw new NotFoundException('Producto no encontrado');
    });
    if (actor) {
      await this.audit.log({
        user: actor,
        action: active ? 'PRODUCT_RESTORE' : 'PRODUCT_DEACTIVATE',
        module: 'products',
        entityId: p.id,
        summary: `Producto ${active ? 'reactivado' : 'desactivado'}: ${p.code} · ${p.name}`,
        ipAddress: req ? extractClientIp(req) : '',
        userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return toProduct(p);
  }
}

@ApiTags('Productos')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private s: ProductsService) {}

  @Get() @RequirePermissions('products.read') list(@Query() q: any) { return this.s.list(q); }
  @Get(':id') @RequirePermissions('products.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.get(id); }
  @Post() @RequirePermissions('products.write') create(@Body() dto: ProductDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.create(dto, actor, req); }
  @Patch(':id') @RequirePermissions('products.write') update(@Param('id', SafeUuidPipe) id: string, @Body() dto: UpdateProductDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(id, dto, actor, req); }
  @Delete(':id') @RequirePermissions('products.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setActive(id, false, actor, req); }
  @Post(':id/restore') @RequirePermissions('products.write') restore(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setActive(id, true, actor, req); }
}

@ApiTags('Categorías y marcas')
@ApiBearerAuth()
@Controller()
export class LookupsController {
  constructor(private prisma: PrismaService) {}

  @Get('categories') @RequirePermissions('products.read') categories() { return this.prisma.category.findMany({ orderBy: { name: 'asc' } }); }
  @Post('categories') @RequirePermissions('products.write') async addCategory(@Body() b: { name: string }) { if (!b?.name?.trim()) throw new BadRequestException('Nombre requerido'); return this.prisma.category.upsert({ where: { name: b.name.trim() }, create: { name: b.name.trim() }, update: {} }); }
  @Get('brands') @RequirePermissions('products.read') brands() { return this.prisma.brand.findMany({ orderBy: { name: 'asc' } }); }
  @Post('brands') @RequirePermissions('products.write') async addBrand(@Body() b: { name: string }) { if (!b?.name?.trim()) throw new BadRequestException('Nombre requerido'); return this.prisma.brand.upsert({ where: { name: b.name.trim() }, create: { name: b.name.trim() }, update: {} }); }
}

@Module({ controllers: [ProductsController, LookupsController], providers: [ProductsService], exports: [ProductsService] })
export class ProductsModule {}
