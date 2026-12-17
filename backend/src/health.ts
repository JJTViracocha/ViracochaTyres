import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './modules/auth/auth.types';
import { PrismaService } from './prisma/prisma.service';

@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private db: PrismaService) {}

  @Get()
  live() { return { ok: true }; }

  @Get('ready')
  async ready() {
    try {
      if (await this.db.hasRecoveryColumns()) return { ok: true };
    } catch {
      throw new ServiceUnavailableException('Base no disponible');
    }
    throw new ServiceUnavailableException('Esquema pendiente de actualización');
  }
}
