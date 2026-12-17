import { Controller, Get, Global, Injectable, Logger, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { sanitizeMetadata } from '../../common/security';
import { AuthUser, RequirePermissions } from '../auth/auth.types';

export interface AuditEntry {
  user?: Pick<AuthUser, 'id' | 'email' | 'fullName'> | null;
  userId?: string | null;
  userEmail?: string;
  userName?: string;
  action: string;
  module: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED';
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger('AuditService');

  constructor(private prisma: PrismaService) {}

  async log(entry: AuditEntry, tx?: Tx) {
    const db = tx || this.prisma;
    try {
      await db.auditLog.create({
        data: {
          userId: entry.user?.id ?? entry.userId ?? null,
          userEmail: '',
          userName: '',
          action: entry.action,
          module: entry.module,
          entityId: entry.entityId ?? null,
          // Los resúmenes originales pueden contener correos, nombres y texto del formulario.
          summary: entry.action.replace(/_/g, ' ').slice(0, 500),
          metadata: entry.metadata ? sanitizeMetadata(Object.fromEntries(Object.entries(entry.metadata).filter(([key]) =>
            ['roles','required','userRoles','changed','status','isActive','permissions','roleCode'].includes(key)))) : undefined,
          ipAddress: (entry.ipAddress || '').slice(0, 64),
          userAgent: (entry.userAgent || '').slice(0, 240),
          outcome: entry.outcome || 'SUCCESS',
        },
      });
    } catch (e: any) {
      this.logger.warn(`No se pudo registrar auditoría (${entry.action})`);
    }
  }

  async list(q: {
    module?: string;
    action?: string;
    outcome?: string;
    userId?: string;
    search?: string;
    from?: string;
    to?: string;
    limit?: string;
  }) {
    const take = Math.min(Math.max(Number(q.limit) || 200, 1), 500);
    const where: any = {};
    if (q.module) where.module = q.module;
    if (q.action) where.action = q.action;
    if (q.outcome) where.outcome = q.outcome;
    if (q.userId) where.userId = q.userId;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) where.createdAt.gte = new Date(q.from + 'T00:00:00');
      if (q.to) where.createdAt.lte = new Date(q.to + 'T23:59:59.999');
    }
    if (q.search?.trim()) {
      const s = q.search.trim();
      where.OR = [
        { summary: { contains: s, mode: 'insensitive' } },
        { userEmail: { contains: s, mode: 'insensitive' } },
        { userName: { contains: s, mode: 'insensitive' } },
        { action: { contains: s, mode: 'insensitive' } },
        { entityId: { contains: s, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      userEmail: '',
      userName: r.userId ? 'Cuenta ' + r.userId.slice(0, 8) : '',
      action: r.action,
      module: r.module,
      entityId: r.entityId,
      summary: r.summary,
      metadata: r.metadata,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      outcome: r.outcome,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

@ApiTags('Auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private s: AuditService) {}

  @Get()
  @RequirePermissions('audit.read')
  list(@Query() q: any) {
    return this.s.list(q);
  }
}

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
