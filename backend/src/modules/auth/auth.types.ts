import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PrismaService, Tx } from '../../prisma/prisma.service';
import { ALL_PERMISSIONS, ROLE_DEFINITIONS } from '../../common/security';

export const IS_PUBLIC_KEY = 'vt:isPublic';
export const PERMISSIONS_KEY = 'vt:permissions';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  phone: string;
  isActive: boolean;
  mustChangePassword: boolean;
  customerId: string | null;
  lastLoginAt: string | null;
  roles: string[];
  permissions: string[];
  sessionId?: string;
}

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  const req = ctx.switchToHttp().getRequest();
  return req.user as AuthUser | undefined;
});

/** Sincroniza permisos y roles del sistema de forma idempotente (no crea usuarios ni sobrescribe permisos personalizados de roles existentes). */
export async function ensureRbacSeeded(prisma: PrismaService | Tx) {
  for (const perm of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      create: perm,
      update: { module: perm.module, name: perm.name, description: perm.description },
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  for (const rDef of ROLE_DEFINITIONS) {
    const existing = await prisma.role.findUnique({ where: { code: rDef.code }, include: { permissions: true } });
    if (!existing) {
      const created = await prisma.role.create({
        data: { code: rDef.code, name: rDef.name, description: rDef.description, isSystem: true },
      });
      const rows = rDef.permissions
        .map((code) => permByCode.get(code))
        .filter((id): id is string => !!id)
        .map((permissionId) => ({ roleId: created.id, permissionId }));
      if (rows.length) {
        await prisma.rolePermission.createMany({ data: rows, skipDuplicates: true });
      }
    } else if (rDef.code === 'SUPERADMIN') {
      // Garantiza que SUPERADMIN conserve siempre todos los permisos, incluso al ampliar permisos futuros.
      const currentSet = new Set(existing.permissions.map((rp) => rp.permissionId));
      const missing = allPerms
        .filter((p) => !currentSet.has(p.id))
        .map((p) => ({ roleId: existing.id, permissionId: p.id }));
      if (missing.length) {
        await prisma.rolePermission.createMany({ data: missing, skipDuplicates: true });
      }
    }
  }
}
