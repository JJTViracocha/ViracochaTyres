import { IsEmail, IsOptional, IsString, Matches } from 'class-validator';
import { Body, Controller, Get, Injectable, Module, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { extractClientIp, extractUserAgent } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export const DEFAULT_SETTINGS: Record<string, string> = {
  name: 'ViracochaTyres', slogan: 'LA FUERZA DETRÁS DE CADA KILÓMETRO',
  phone: '+591 77278566', email: 'viracochatyres@gmail.com', address: 'Bolivia',
  whatsapp: '59177278566', whatsappLabel: '+591 77278566', hours: '',
  nit: '', quotationConditions: 'Precios en bolivianos (Bs). Validez de la oferta según fecha de vencimiento. Sujeto a disponibilidad de stock. Llantas usadas vendidas en el estado indicado en su ficha.',
};

export class SettingsDto {
  @IsOptional() @Matches(/\S/, { message: 'Ingrese el nombre de la empresa' }) name?: string;
  @IsOptional() @IsEmail({}, { message: 'Correo de empresa inválido' }) email?: string;
  @IsOptional() @Matches(/^\+?(?:[ -]*\d){6,15}$/, { message: 'Teléfono de empresa inválido' }) phone?: string;
  @IsOptional() @Matches(/^\d{7,15}$/, { message: 'WhatsApp debe contener solo dígitos' }) whatsapp?: string;
  @IsOptional() @IsString() whatsappLabel?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() slogan?: string;
  @IsOptional() @IsString() hours?: string;
  @IsOptional() @IsString() nit?: string;
  @IsOptional() @IsString() quotationConditions?: string;
}

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  async get() {
    const rows = await this.prisma.setting.findMany();
    const settings = { ...DEFAULT_SETTINGS };
    const obsolete = new Set(['59170000000', '+591 700 00000', '+591 2 2000000', 'ventas@viracochatyres.bo',
      'Av. Periférica 1234, Zona Norte, La Paz - Bolivia', 'Lunes a viernes 8:00 – 18:30 · Sábados 8:00 – 13:00']);
    for (const row of rows) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, row.key) && !obsolete.has(row.value)) settings[row.key] = row.value;
    }
    return settings;
  }
  async update(body: Record<string, any>, actor?: AuthUser, req?: Request) {
    const changed: string[] = [];
    for (const [k, v] of Object.entries(body || {})) {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, k)) continue;
      changed.push(k);
      await this.prisma.setting.upsert({ where: { key: k }, create: { key: k, value: String(v ?? '') }, update: { value: String(v ?? '') } });
    }
    if (actor && changed.length) {
      await this.audit.log({
        user: actor, action: 'SETTINGS_UPDATE', module: 'settings',
        summary: `Configuración de la empresa actualizada (${changed.join(', ')})`,
        metadata: { changed },
        ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '',
      });
    }
    return this.get();
  }
}

@ApiTags('Configuración')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private s: SettingsService) {}
  @Get() @RequirePermissions('settings.read') get() { return this.s.get(); }
  @Put() @RequirePermissions('settings.write') update(@Body() b: SettingsDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.update(b, actor, req); }
}
@Module({ controllers: [SettingsController], providers: [SettingsService], exports: [SettingsService] })
export class SettingsModule {}
