import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsBoolean, IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { extractClientIp, extractUserAgent, hashPassword, SafeUuidPipe, validatePasswordStrength } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class CreateUserDto {
  @IsEmail({}, { message: 'Correo electrónico inválido' })
  email: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'El nombre de usuario debe tener al menos 3 caracteres' })
  username?: string;

  @IsString()
  @MinLength(3, { message: 'El nombre completo debe tener al menos 3 caracteres' })
  fullName: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(10, { message: 'La contraseña debe tener al menos 10 caracteres' })
  password: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Asigne al menos un rol' })
  @IsString({ each: true })
  roles: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  mustChangePassword?: boolean;
}

export class UpdateUserDto {
  @IsOptional()
  @IsEmail({}, { message: 'Correo electrónico inválido' })
  email?: string;

  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'El usuario debe tener al menos un rol' })
  @IsString({ each: true })
  roles?: string[];
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(10, { message: 'La contraseña temporal debe tener al menos 10 caracteres' })
  newPassword: string;

  @IsOptional()
  @IsBoolean()
  mustChangePassword?: boolean;
}

export class UpdateRolePermissionsDto {
  @IsArray()
  @IsString({ each: true })
  permissionCodes: string[];
}

const USER_INC = {
  roles: { include: { role: true } },
  sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, lastUsedAt: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true } },
};

function mapUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    fullName: u.fullName,
    phone: u.phone,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    failedLoginAttempts: u.failedLoginAttempts,
    lockedUntil: u.lockedUntil ? u.lockedUntil.toISOString() : null,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    customerId: u.customerId,
    createdAt: u.createdAt.toISOString(),
    roles: (u.roles || []).map((ur: any) => ({ code: ur.role.code, name: ur.role.name })),
    activeSessions: (u.sessions || []).length,
  };
}

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async list(q: { search?: string; role?: string; active?: string }) {
    const where: any = {};
    if (q.active === 'true') where.isActive = true;
    else if (q.active === 'false') where.isActive = false;
    if (q.role) where.roles = { some: { role: { code: q.role } } };
    if (q.search?.trim()) {
      const s = q.search.trim();
      where.OR = [
        { fullName: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
        { username: { contains: s, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.user.findMany({
      where,
      include: {
        roles: { include: { role: true } },
        sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(mapUser);
  }

  async get(id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, include: USER_INC });
    if (!u) throw new NotFoundException('Usuario no encontrado');
    return mapUser(u);
  }

  async create(dto: CreateUserDto, actor: AuthUser, req: Request) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username?.trim().toLowerCase() || null;
    const fullName = dto.fullName.trim();

    if (dto.roles.includes('SUPERADMIN') && !actor.roles.includes('SUPERADMIN')) {
      throw new ForbiddenException('Solo un SUPERADMIN puede crear o asignar el rol SUPERADMIN');
    }

    validatePasswordStrength(dto.password, { email, username: username || undefined, fullName });

    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Ya existe un usuario con ese correo electrónico');
    }
    if (username && (await this.prisma.user.findUnique({ where: { username } }))) {
      throw new ConflictException('Ya existe un usuario con ese nombre de usuario');
    }

    const roles = await this.prisma.role.findMany({ where: { code: { in: dto.roles } } });
    if (roles.length !== new Set(dto.roles).size) {
      throw new BadRequestException('Uno o más roles especificados no existen');
    }

    const passwordHash = await hashPassword(dto.password);
    const created = await this.prisma.run(async (tx) => {
      return tx.user.create({
        data: {
          email,
          username,
          fullName,
          phone: dto.phone?.trim() || '',
          passwordHash,
          resetHash: null, resetExpires: null,
          isActive: dto.isActive ?? true,
          mustChangePassword: dto.mustChangePassword ?? false,
          roles: {
            create: roles.map((r) => ({ roleId: r.id, assignedBy: actor.id })),
          },
        },
        include: USER_INC,
      });
    });

    await this.audit.log({
      user: actor,
      action: 'USER_CREATE',
      module: 'users',
      entityId: created.id,
      summary: `Usuario creado: ${created.email} (${dto.roles.join(', ')})`,
      metadata: { email: created.email, roles: dto.roles, isActive: created.isActive },
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });

    return mapUser(created);
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser, req: Request) {
    const cur = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!cur) throw new NotFoundException('Usuario no encontrado');

    const curRoles = cur.roles.map((r) => r.role.code);
    const targetIsSuper = curRoles.includes('SUPERADMIN');
    if (targetIsSuper && !actor.roles.includes('SUPERADMIN')) {
      throw new ForbiddenException('Solo un SUPERADMIN puede modificar una cuenta SUPERADMIN');
    }
    if (dto.roles?.includes('SUPERADMIN') && !actor.roles.includes('SUPERADMIN')) {
      throw new ForbiddenException('Solo un SUPERADMIN puede asignar el rol SUPERADMIN');
    }
    if (id === actor.id && dto.isActive === false) {
      throw new BadRequestException('No puede desactivar su propia cuenta');
    }

    // Impedir dejar el sistema sin SUPERADMIN activo
    if (targetIsSuper && (dto.isActive === false || (dto.roles && !dto.roles.includes('SUPERADMIN')))) {
      const otherSupers = await this.prisma.user.count({
        where: { id: { not: id }, isActive: true, roles: { some: { role: { code: 'SUPERADMIN' } } } },
      });
      if (otherSupers === 0) {
        throw new BadRequestException('Debe existir al menos un SUPERADMIN activo en el sistema');
      }
    }

    const email = dto.email ? dto.email.trim().toLowerCase() : undefined;
    if (email && email !== cur.email && (await this.prisma.user.findUnique({ where: { email } }))) {
      throw new ConflictException('Ya existe otro usuario con ese correo electrónico');
    }
    const username = dto.username !== undefined ? (dto.username.trim().toLowerCase() || null) : undefined;
    if (username && username !== cur.username && (await this.prisma.user.findUnique({ where: { username } }))) {
      throw new ConflictException('Ya existe otro usuario con ese nombre de usuario');
    }

    let roleIds: string[] | undefined;
    if (dto.roles) {
      const foundRoles = await this.prisma.role.findMany({ where: { code: { in: dto.roles } } });
      if (foundRoles.length !== new Set(dto.roles).size) {
        throw new BadRequestException('Uno o más roles especificados no existen');
      }
      roleIds = foundRoles.map((r) => r.id);
    }

    await this.prisma.run(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(email !== undefined ? { email, resetHash: null, resetExpires: null } : {}),
          ...(username !== undefined ? { username } : {}),
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive, resetHash: null, resetExpires: null } : {}),
        },
      });
      if (roleIds) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId: id, roleId, assignedBy: actor.id })),
        });
      }
      if (dto.isActive === false) {
        await tx.refreshSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });

    await this.audit.log({
      user: actor,
      action: dto.roles ? 'USER_ROLES_OR_UPDATE' : 'USER_UPDATE',
      module: 'users',
      entityId: id,
      summary: `Usuario actualizado: ${email || cur.email}`,
      metadata: { isActive: dto.isActive, roles: dto.roles },
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });

    return this.get(id);
  }

  async resetPassword(id: string, dto: ResetPasswordDto, actor: AuthUser, req: Request) {
    const cur = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!cur) throw new NotFoundException('Usuario no encontrado');

    if (cur.roles.some((r) => r.role.code === 'SUPERADMIN') && !actor.roles.includes('SUPERADMIN')) {
      throw new ForbiddenException('Solo un SUPERADMIN puede restablecer la contraseña de un SUPERADMIN');
    }

    validatePasswordStrength(dto.newPassword, {
      email: cur.email,
      username: cur.username || undefined,
      fullName: cur.fullName,
    });

    const passwordHash = await hashPassword(dto.newPassword);
    const revoked = await this.prisma.run(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          resetHash: null, resetExpires: null,
          passwordChangedAt: new Date(),
          mustChangePassword: dto.mustChangePassword ?? true,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      return tx.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await this.audit.log({
      user: actor,
      action: 'USER_PASSWORD_RESET',
      module: 'users',
      entityId: id,
      summary: `Restablecimiento administrativo de contraseña para ${cur.email} (${revoked.count} sesiones revocadas)`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });

    return { ok: true, sessionsRevoked: revoked.count };
  }

  async unlock(id: string, actor: AuthUser, req: Request) {
    const cur = await this.prisma.user.findUnique({ where: { id } });
    if (!cur) throw new NotFoundException('Usuario no encontrado');
    await this.prisma.user.update({
      where: { id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await this.audit.log({
      user: actor,
      action: 'USER_UNLOCK',
      module: 'users',
      entityId: id,
      summary: `Cuenta desbloqueada: ${cur.email}`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });
    return this.get(id);
  }

  async userSessions(id: string) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw new NotFoundException('Usuario no encontrado');
    const rows = await this.prisma.refreshSession.findMany({
      where: { userId: id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
    return rows.map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt.toISOString(),
      lastUsedAt: s.lastUsedAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
    }));
  }

  async revokeAllSessions(id: string, actor: AuthUser, req: Request) {
    const cur = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!cur) throw new NotFoundException('Usuario no encontrado');
    if (cur.roles.some((r) => r.role.code === 'SUPERADMIN') && !actor.roles.includes('SUPERADMIN')) {
      throw new ForbiddenException('Solo un SUPERADMIN puede revocar sesiones de un SUPERADMIN');
    }
    const res = await this.prisma.refreshSession.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      user: actor,
      action: 'USER_SESSIONS_REVOKED',
      module: 'users',
      entityId: id,
      summary: `Revocadas ${res.count} sesión(es) activa(s) de ${cur.email}`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });
    return { ok: true, revokedCount: res.count };
  }

  async listRoles() {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
      orderBy: { code: 'asc' },
    });
    return roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      usersCount: r._count.users,
      permissions: r.permissions.map((rp) => rp.permission.code).sort(),
    }));
  }

  async listPermissions() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] });
  }

  async updateRolePermissions(roleId: string, permissionCodes: string[], actor: AuthUser, req: Request) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Rol no encontrado');
    if (role.code === 'SUPERADMIN') {
      throw new BadRequestException('Los permisos de SUPERADMIN no se pueden restringir');
    }
    const perms = await this.prisma.permission.findMany({ where: { code: { in: permissionCodes } } });
    if (perms.length !== new Set(permissionCodes).size) {
      throw new BadRequestException('Uno o más códigos de permiso no existen');
    }

    await this.prisma.run(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (perms.length) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({ roleId, permissionId: p.id })),
        });
      }
    });

    await this.audit.log({
      user: actor,
      action: 'ROLE_PERMISSIONS_UPDATE',
      module: 'roles',
      entityId: roleId,
      summary: `Matriz de permisos actualizada para el rol ${role.code} (${perms.length} permisos)`,
      metadata: { roleCode: role.code, permissions: permissionCodes },
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });

    return this.listRoles();
  }
}

@ApiTags('Usuarios y roles')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(private s: UsersService) {}

  @Get('users')
  @RequirePermissions('users.read')
  list(@Query() q: any) {
    return this.s.list(q);
  }

  @Get('users/:id')
  @RequirePermissions('users.read')
  get(@Param('id', SafeUuidPipe) id: string) {
    return this.s.get(id);
  }

  @Post('users')
  @RequirePermissions('users.write')
  create(@Body() dto: CreateUserDto, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.s.create(dto, actor, req);
  }

  @Patch('users/:id')
  @RequirePermissions('users.write')
  update(
    @Param('id', SafeUuidPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.s.update(id, dto, actor, req);
  }

  @Post('users/:id/reset-password')
  @RequirePermissions('users.write')
  resetPassword(
    @Param('id', SafeUuidPipe) id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.s.resetPassword(id, dto, actor, req);
  }

  @Post('users/:id/unlock')
  @RequirePermissions('users.write')
  unlock(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.s.unlock(id, actor, req);
  }

  @Get('users/:id/sessions')
  @RequirePermissions('users.read')
  sessions(@Param('id', SafeUuidPipe) id: string) {
    return this.s.userSessions(id);
  }

  @Post('users/:id/revoke-sessions')
  @RequirePermissions('users.write')
  revokeSessions(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.s.revokeAllSessions(id, actor, req);
  }

  @Get('roles')
  @RequirePermissions('users.read')
  roles() {
    return this.s.listRoles();
  }

  @Get('permissions')
  @RequirePermissions('users.read')
  permissions() {
    return this.s.listPermissions();
  }

  @Put('roles/:id/permissions')
  @RequirePermissions('roles.manage')
  updateRolePermissions(
    @Param('id', SafeUuidPipe) id: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.s.updateRolePermissions(id, dto.permissionCodes, actor, req);
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
