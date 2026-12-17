import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { extractClientIp, extractUserAgent, safeEqual } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthService, JWT_SECRET } from './auth.service';
import { AuthUser, IS_PUBLIC_KEY, PERMISSIONS_KEY } from './auth.types';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const configured = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  }
  return false;
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) return true;

    const origin = req.headers.origin;
    if (origin && !isOriginAllowed(origin)) {
      throw new ForbiddenException('Origen de solicitud no permitido');
    }

    const hasAuthCookie = Boolean(req.cookies?.vt_access || req.cookies?.vt_refresh);

    // Si la solicitud usa cookies de sesión (navegador), exige validación CSRF Double-Submit.
    if (hasAuthCookie) {
      const cookieCsrf = req.cookies?.vt_csrf;
      const headerCsrf = req.headers['x-csrf-token'];
      if (
        typeof cookieCsrf !== 'string' ||
        typeof headerCsrf !== 'string' ||
        cookieCsrf.length < 32 ||
        !safeEqual(cookieCsrf, headerCsrf)
      ) {
        throw new ForbiddenException('Token CSRF inválido o ausente');
      }
    }

    return true;
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private prisma: PrismaService,
    private authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Logout con bearer también debe identificar y revocar la sesión.
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    if (isPublic && !(req.path === '/api/auth/logout' && !req.cookies?.vt_refresh &&
      req.headers.authorization?.startsWith('Bearer '))) return true;

    const bearer =
      typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : undefined;
    const cookieToken = typeof req.cookies?.vt_access === 'string' ? req.cookies.vt_access : undefined;
    const token = bearer || cookieToken;

    if (!token) {
      throw new UnauthorizedException('Autenticación requerida');
    }

    let payload: any;
    try {
      payload = this.jwt.verify(token, { secret: JWT_SECRET });
    } catch {
      throw new UnauthorizedException('Sesión expirada o token no válido');
    }

    if (!payload?.sub || !payload?.sid) {
      throw new UnauthorizedException('Token malformado');
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { isActive: true, passwordChangedAt: true } } },
    });

    if (!session || session.userId !== payload.sub || session.revokedAt !== null || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('La sesión fue cerrada o revocada');
    }

    if (!session.user.isActive) {
      throw new UnauthorizedException('Cuenta desactivada');
    }

    const pwChangedSec = Math.floor(session.user.passwordChangedAt.getTime() / 1000);
    if (typeof payload.iat === 'number' && payload.iat < pwChangedSec) {
      throw new UnauthorizedException('La sesión expiró por cambio de contraseña');
    }

    const authUser = await this.authService.loadAuthUser(session.userId, session.id);
    if (!authUser) throw new UnauthorizedException('Usuario no disponible');

    if (authUser.mustChangePassword && !['/api/auth/me', '/api/auth/change-password', '/api/auth/sessions'].includes(req.path)) {
      throw new ForbiddenException('Debe cambiar su contraseña antes de continuar');
    }
    req.user = authUser;
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user) throw new UnauthorizedException('Autenticación requerida');

    if (user.roles.includes('SUPERADMIN')) return true;

    const hasAll = required.every((perm) => user.permissions.includes(perm));
    if (!hasAll) {
      await this.audit.log({
        user,
        action: 'ACCESS_DENIED',
        module: 'security',
        summary: `Acceso denegado a ${req.method} ${req.path} (requiere: ${required.join(', ')})`,
        metadata: { required, userRoles: user.roles },
        ipAddress: extractClientIp(req),
        userAgent: extractUserAgent(req),
        outcome: 'DENIED',
      });
      throw new ForbiddenException('No tiene permisos suficientes para realizar esta acción');
    }

    return true;
  }
}
