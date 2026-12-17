import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { toInquiry } from '../../common/mappers';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, Public, RequirePermissions } from '../auth/auth.types';
import { CatalogService } from './catalog.service';
import { SettingsModule, SettingsService } from '../settings/settings.module';

export class InquiryDto {
  @IsString() @MinLength(3, { message: 'Ingrese su nombre' }) name: string;
  @IsString() @Matches(/^\+?(?:[ -]*\d){7,15}$/, { message: 'Ingrese un teléfono o WhatsApp válido' }) phone: string;
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() productName?: string;
  @IsString() @MinLength(10, { message: 'Escriba su consulta (mínimo 10 caracteres)' }) message: string;
}

@Injectable()
export class InquiriesService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async create(d: InquiryDto, req?: Request) {
    const q = await this.prisma.inquiry.create({
      data: {
        name: d.name.trim(),
        phone: d.phone.trim(),
        productId: d.productId || null,
        productName: d.productName || 'Consulta general',
        message: d.message.trim(),
      },
    });
    if (req) {
      await this.audit.log({
        action: 'PUBLIC_INQUIRY_CREATE',
        module: 'public',
        entityId: q.id,
        summary: `Consulta web recibida de ${q.name} (${q.productName})`,
        ipAddress: extractClientIp(req),
        userAgent: extractUserAgent(req),
      });
    }
    return toInquiry(q);
  }

  async list() {
    return (await this.prisma.inquiry.findMany({ orderBy: { date: 'desc' } })).map(toInquiry);
  }

  async attend(id: string, actor?: AuthUser, req?: Request) {
    await this.prisma.inquiry.update({ where: { id }, data: { status: 'Atendida' } }).catch(() => {
      throw new NotFoundException('Consulta no encontrada');
    });
    await this.audit.log({
      user: actor,
      action: 'INQUIRY_ATTEND',
      module: 'inquiries',
      entityId: id,
      summary: `Consulta web marcada como atendida`,
      ipAddress: req ? extractClientIp(req) : '',
      userAgent: req ? extractUserAgent(req) : '',
    });
    return { ok: true };
  }
}

/** Endpoints públicos: solo exponen información comercial (sin costos, márgenes ni proveedores). */
@ApiTags('Catálogo público')
@Public()
@Controller('public')
export class PublicController {
  constructor(private catalog: CatalogService, private inquiries: InquiriesService, private settings: SettingsService) {}

  @Get('catalog')
  list() {
    return this.catalog.list();
  }

  @Get('catalog/:id')
  async get(@Param('id', SafeUuidPipe) id: string) {
    const p = await this.catalog.get(id);
    if (!p) throw new NotFoundException('Producto no disponible');
    return p;
  }

  @Post('inquiries')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  create(@Body() d: InquiryDto, @Req() req: Request) {
    return this.inquiries.create(d, req);
  }

  @Get('company')
  async company() {
    const s = await this.settings.get();
    const { quotationConditions: _qc, nit: _nit, ...pub } = s;
    return pub;
  }
}

@ApiTags('Consultas')
@ApiBearerAuth()
@Controller('inquiries')
export class InquiriesController {
  constructor(private s: InquiriesService) {}

  @Get()
  @RequirePermissions('inquiries.read')
  list() {
    return this.s.list();
  }

  @Patch(':id/attend')
  @RequirePermissions('inquiries.write')
  attend(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.s.attend(id, actor, req);
  }
}

@Module({ imports: [SettingsModule], controllers: [PublicController, InquiriesController], providers: [CatalogService, InquiriesService] })
export class PublicModule {}
