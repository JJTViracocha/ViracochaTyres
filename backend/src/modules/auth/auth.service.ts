import { mailConfiguration, sendMail } from './mail';
import { consumeCaptcha } from './captcha';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as fs from 'fs';
import * as path from 'path';
import type { CookieOptions, Request, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dummyPasswordVerify,
  extractClientIp,
  extractUserAgent,
  generateSecureToken,
  hashPassword,
  hashToken,
  safeDiagnostic,
  validatePasswordStrength,
  verifyPassword,
} from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, ensureRbacSeeded } from './auth.types';

const MAX_FAILED_ATTEMPTS = 3;
const LOCK_MINUTES = 15;
const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 7;

export function resolveJwtSecret(): string {
  const env = process.env.JWT_ACCESS_SECRET?.trim();
  if (env && env.length >= 32) return env;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_ACCESS_SECRET debe definirse en producción con al menos 32 caracteres');
  }
  const secretPath = path.resolve(process.cwd(), '.runtime-jwt-secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = generateSecureToken(48);
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return generateSecureToken(48);
  }
}

export const JWT_SECRET = resolveJwtSecret();

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger('AuthService');

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private audit: AuditService,
  ) {}

  async onModuleInit() {
    await ensureRbacSeeded(this.prisma);
    if (!process.env.JWT_ACCESS_SECRET && process.env.NODE_ENV !== 'production') {
      this.logger.warn(
        'JWT_ACCESS_SECRET no definido en .env; usando secreto local efímero en .runtime-jwt-secret (solo desarrollo).',
      );
    }
  }

  private cookieBase(): CookieOptions {
    const secure =
      process.env.COOKIE_SECURE === 'true' ||
      (process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false');
    return { sameSite: 'lax', secure };
  }

  setAuthCookies(res: Response, accessToken: string, refreshToken: string, csrfToken: string) {
    const base = this.cookieBase();
    res.cookie('vt_access', accessToken, {
      ...base,
      httpOnly: true,
      path: '/api',
      maxAge: ACCESS_TTL_SECONDS * 1000,
    });
    res.cookie('vt_refresh', refreshToken, {
      ...base,
      httpOnly: true,
      path: '/api/auth',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
    res.cookie('vt_csrf', csrfToken, {
      ...base,
      httpOnly: false,
      path: '/',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
  }

  ensureCsrfCookie(req: Request, res: Response): string {
    const existing = req.cookies?.vt_csrf;
    if (typeof existing === 'string' && existing.length >= 32) return existing;
    const token = generateSecureToken(32);
    res.cookie('vt_csrf', token, {
      ...this.cookieBase(),
      httpOnly: false,
      path: '/',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
    return token;
  }

  clearAuthCookies(res: Response) {
    const base = this.cookieBase();
    res.clearCookie('vt_access', { ...base, httpOnly: true, path: '/api' });
    res.clearCookie('vt_refresh', { ...base, httpOnly: true, path: '/api/auth' });
    res.clearCookie('vt_csrf', { ...base, httpOnly: false, path: '/' });
  }

  async loadAuthUser(userId: string, sessionId?: string): Promise<AuthUser | null> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, username: true, fullName: true, phone: true,
        isActive: true, mustChangePassword: true, customerId: true, lastLoginAt: true,
        roles: {
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
      },
    });
    if (!u) return null;
    const roles = u.roles.map((ur) => ur.role.code);
    const permSet = new Set<string>();
    for (const ur of u.roles) {
      for (const rp of ur.role.permissions) {
        permSet.add(rp.permission.code);
      }
    }
    return {
      id: u.id,
      email: u.email,
      username: u.username,
      fullName: u.fullName,
      phone: u.phone,
      isActive: u.isActive,
      mustChangePassword: u.mustChangePassword,
      customerId: u.customerId,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      roles,
      permissions: [...permSet].sort(),
      sessionId,
    };
  }

  private signAccessToken(user: AuthUser, sessionId: string): string {
    return this.jwt.sign(
      {
        sub: user.id,
        sid: sessionId,
        email: user.email,
        roles: user.roles,
      },
      { secret: JWT_SECRET, expiresIn: ACCESS_TTL_SECONDS },
    );
  }

  private async issueSession(
    userId: string,
    req: Request,
    expectedHash: string,
  ): Promise<{ sessionId: string; rawRefresh: string; accessToken: string; user: AuthUser }> {
    const rawRefresh = generateSecureToken(48);
    const tokenHash = hashToken(rawRefresh);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    const session = await this.prisma.run(async tx => {
      const accepted = await tx.user.updateMany({
        where: { id: userId, passwordHash: expectedHash, isActive: true,
          OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }] },
        data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
      });
      if (!accepted.count) throw new UnauthorizedException('Credenciales inválidas');
      return tx.refreshSession.create({
        data: { userId, familyId: generateSecureToken(16), tokenHash,
          ipAddress: extractClientIp(req), userAgent: extractUserAgent(req), expiresAt },
      });
    });
    const user = await this.loadAuthUser(userId, session.id);
    if (!user) throw new UnauthorizedException('Usuario no disponible');
    const accessToken = this.signAccessToken(user, session.id);
    return { sessionId: session.id, rawRefresh, accessToken, user };
  }

  async requestReset(email: string, req: Request) {
    let url: URL;
    try {
      url = mailConfiguration();
    } catch (error) {
      this.logger.error('Recuperación sin configurar. ' + (error as Error).message);
      throw new ServiceUnavailableException('La recuperación por correo no está disponible. Contacte al administrador.');
    }
    if (!await this.prisma.hasRecoveryColumns()) {
      this.logger.error('Recuperación pendiente de migración 20261215010000_recovery');
      throw new ServiceUnavailableException('La recuperación por correo no está disponible. Contacte al administrador.');
    }
    // Misma respuesta para cualquier dirección. El resultado SMTP solo se registra en el servidor.
    void this.deliverReset(email.trim().toLowerCase(), req, url).catch(error =>
      this.logger.error(`Recuperación fallida. ${safeDiagnostic(error)}`));
    return { ok: true };
  }

  private async deliverReset(email: string, req: Request, url: URL) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    await this.audit.log({ userId: user?.id, action: 'RESET_REQUEST', module: 'auth',
      summary: 'Solicitud de recuperación', ipAddress: extractClientIp(req), userAgent: extractUserAgent(req) });
    if (!user?.isActive) return;
    const token = generateSecureToken(32);
    url.hash = token;
    const resetHash = hashToken(token);
    const saved = await this.prisma.user.updateMany({
      where: { id: user.id, email, isActive: true, passwordHash: user.passwordHash },
      data: { resetHash, resetExpires: new Date(Date.now() + 900000) },
    });
    if (!saved.count) return;
    try {
      await sendMail({ email, link: url.href });
    } catch (error) {
      this.logger.error('Fallo de entrega de recuperación. ' + (error as Error).message);
      await this.prisma.user.updateMany({ where: { resetHash }, data: { resetHash: null, resetExpires: null } });
      await this.audit.log({ userId: user.id, action: 'RESET_MAIL_FAILED', module: 'auth',
        summary: 'Error de entrega al proveedor', outcome: 'FAILURE', ipAddress: extractClientIp(req), userAgent: extractUserAgent(req) });
      return;
    }
    await this.audit.log({ userId: user.id, action: 'RESET_MAIL_ACCEPTED', module: 'auth',
      summary: 'Solicitud aceptada por el proveedor de correo', ipAddress: extractClientIp(req), userAgent: extractUserAgent(req) });
  }

  async resetPassword(token: string, password: string, req: Request) {
    const resetHash = hashToken(token);
    const invalid = new BadRequestException('Enlace inválido o vencido');
    const u = await this.prisma.user.findUnique({
      where: { resetHash },
      select: { id: true, isActive: true, email: true, username: true, fullName: true,
        passwordHash: true, resetExpires: true },
    });
    if (!u?.isActive || !u.resetExpires || u.resetExpires <= new Date()) throw invalid;
    validatePasswordStrength(password, { email: u.email, username: u.username || undefined, fullName: u.fullName });
    if (await verifyPassword(u.passwordHash, password)) throw new BadRequestException('Elija una contraseña diferente');
    const passwordHash = await hashPassword(password);
    await this.prisma.run(async tx => {
      const now = new Date();
      const result = await tx.user.updateMany({
        where: { id: u.id, isActive: true, resetHash, resetExpires: { gt: now } },
        data: { passwordHash, passwordChangedAt: now, resetHash: null, resetExpires: null,
          mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null },
      });
      if (!result.count) throw invalid;
      await tx.refreshSession.updateMany({ where: { userId: u.id, revokedAt: null }, data: { revokedAt: now } });
    });
    await this.audit.log({ userId: u.id, action: 'PASSWORD_RECOVERED', module: 'auth',
      summary: 'Contraseña recuperada y sesiones revocadas', ipAddress: extractClientIp(req), userAgent: extractUserAgent(req) });
    return { ok: true };
  }

  async login(identifier: string, password: string, captchaId: string, answer: string, req: Request, res: Response) {
    if (!consumeCaptcha(captchaId, answer)) {
      await this.audit.log({ action: 'CAPTCHA_FAILED', module: 'auth', summary: 'CAPTCHA incorrecto o vencido',
        ipAddress: extractClientIp(req), userAgent: extractUserAgent(req), outcome: 'FAILURE' });
      throw new BadRequestException('Código de verificación incorrecto o vencido');
    }
    const norm = identifier.trim().toLowerCase();
    const ip = extractClientIp(req);
    const ua = extractUserAgent(req);

    const u = await this.prisma.user.findFirst({
      select: { id: true, email: true, fullName: true, passwordHash: true, lockedUntil: true, isActive: true },
      where: {
        OR: [{ email: norm }, { username: norm }],
      },
    });

    if (!u) {
      await dummyPasswordVerify(password);
      await this.audit.log({
        action: 'LOGIN_FAILED',
        module: 'auth',
        summary: 'Acceso fallido con identificador desconocido',
        ipAddress: ip,
        userAgent: ua,
        outcome: 'FAILURE',
      });
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (u.lockedUntil && u.lockedUntil > new Date()) {
      await dummyPasswordVerify(password);
      await this.audit.log({
        userId: u.id,
        userEmail: u.email,
        userName: u.fullName,
        action: 'LOGIN_BLOCKED',
        module: 'auth',
        entityId: u.id,
        summary: `Intento de acceso sobre cuenta bloqueada (${u.email})`,
        ipAddress: ip,
        userAgent: ua,
        outcome: 'DENIED',
      });
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const ok = await verifyPassword(u.passwordHash, password);
    if (!ok) {
      // Serializar fallos simultáneos sobre la misma cuenta.
      const { nextFails, lock } = await this.prisma.run(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${u.id} FOR UPDATE`;
        const current = await tx.user.findUniqueOrThrow({
          where: { id: u.id }, select: { passwordHash: true, lockedUntil: true, failedLoginAttempts: true },
        });
        if (current.passwordHash !== u.passwordHash || (current.lockedUntil && current.lockedUntil > new Date()))
          throw new UnauthorizedException('Credenciales inválidas');
        const nextFails = current.lockedUntil ? 1 : current.failedLoginAttempts + 1;
        const lock = nextFails >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null;
        await tx.user.update({ where: { id: u.id }, select: { id: true }, data: { failedLoginAttempts: nextFails, lockedUntil: lock } });
        return { nextFails, lock };
      });
      await this.audit.log({
        userId: u.id,
        userEmail: u.email,
        userName: u.fullName,
        action: lock ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
        module: 'auth',
        entityId: u.id,
        summary: lock
          ? `Cuenta bloqueada tras ${nextFails} intentos fallidos (${u.email})`
          : `Contraseña incorrecta para ${u.email} (intento ${nextFails}/${MAX_FAILED_ATTEMPTS})`,
        ipAddress: ip,
        userAgent: ua,
        outcome: 'FAILURE',
      });
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (!u.isActive) {
      await this.audit.log({
        userId: u.id,
        userEmail: u.email,
        userName: u.fullName,
        action: 'LOGIN_INACTIVE',
        module: 'auth',
        entityId: u.id,
        summary: `Intento de acceso de cuenta desactivada (${u.email})`,
        ipAddress: ip,
        userAgent: ua,
        outcome: 'DENIED',
      });
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const { rawRefresh, accessToken, user } = await this.issueSession(u.id, req, u.passwordHash);
    const csrfToken = generateSecureToken(32);
    this.setAuthCookies(res, accessToken, rawRefresh, csrfToken);

    await this.audit.log({
      user,
      action: 'LOGIN_SUCCESS',
      module: 'auth',
      entityId: user.id,
      summary: `Inicio de sesión exitoso (${user.email})`,
      metadata: { roles: user.roles },
      ipAddress: ip,
      userAgent: ua,
      outcome: 'SUCCESS',
    });

    return { user, csrfToken, accessToken };
  }

  /** Registro público exclusivo para clientes. Nunca permite elegir roles administrativos. */
  async registerClient(
    d: { fullName: string; email: string; phone: string; nit?: string; city?: string; password: string },
    req: Request,
    res: Response,
  ) {
    const email = d.email.trim().toLowerCase();
    const fullName = d.fullName.trim();
    validatePasswordStrength(d.password, { email, fullName });

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('No se pudo completar el registro. Revise los datos o recupere su acceso.');

    const roleCliente = await this.prisma.role.findUnique({ where: { code: 'CLIENTE' } });
    if (!roleCliente) throw new BadRequestException('Rol CLIENTE no inicializado');

    const passwordHash = await hashPassword(d.password);
    const ip = extractClientIp(req);
    const ua = extractUserAgent(req);

    const createdUser = await this.prisma.run(async (tx) => {
      const cust = await tx.customer.create({
        data: {
          name: fullName,
          type: 'Persona natural',
          nit: d.nit?.trim() || '',
          phone: d.phone.trim(),
          whatsapp: d.phone.trim(),
          email,
          city: d.city?.trim() || '',
          active: true,
        },
      });
      const user = await tx.user.create({
        data: {
          email,
          fullName,
          phone: d.phone.trim(),
          passwordHash,
          isActive: true,
          customerId: cust.id,
          lastLoginAt: new Date(),
          roles: { create: { roleId: roleCliente.id } },
        },
      });
      return user;
    });

    const { rawRefresh, accessToken, user } = await this.issueSession(createdUser.id, req, passwordHash);
    const csrfToken = generateSecureToken(32);
    this.setAuthCookies(res, accessToken, rawRefresh, csrfToken);

    await this.audit.log({
      user,
      action: 'CLIENT_REGISTER',
      module: 'auth',
      entityId: user.id,
      summary: `Registro de nuevo cliente (${user.email})`,
      ipAddress: ip,
      userAgent: ua,
      outcome: 'SUCCESS',
    });

    return { user, csrfToken, accessToken };
  }

  async refresh(rawToken: string | undefined, req: Request, res: Response) {
    if (typeof rawToken !== 'string' || !rawToken || rawToken.length > 256) throw new UnauthorizedException('Token de actualización ausente');
    const tokenHash = hashToken(rawToken);
    const ip = extractClientIp(req);
    const ua = extractUserAgent(req);

    const existing = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: { select: { email: true, fullName: true, isActive: true } } },
    });

    if (!existing) {
      this.clearAuthCookies(res);
      throw new UnauthorizedException('Sesión no válida o expirada');
    }

    // Detección de reutilización de refresh token: revocar toda la familia de sesiones.
    if (existing.revokedAt) {
      await this.prisma.refreshSession.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.clearAuthCookies(res);
      await this.audit.log({
        userId: existing.userId,
        userEmail: existing.user.email,
        userName: existing.user.fullName,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        module: 'auth',
        entityId: existing.id,
        summary: `Reutilización detectada de refresh token para ${existing.user.email}; familia de sesiones revocada`,
        ipAddress: ip,
        userAgent: ua,
        outcome: 'DENIED',
      });
      throw new UnauthorizedException('Sesión invalidada por seguridad. Inicie sesión nuevamente.');
    }

    if (existing.expiresAt <= new Date() || !existing.user.isActive) {
      const closed = await this.prisma.refreshSession.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.clearAuthCookies(res);
      if (closed.count && existing.expiresAt <= new Date()) {
        await this.audit.log({ userId: existing.userId, action: 'SESSION_EXPIRED', module: 'auth',
          summary: 'Se intentó renovar una sesión vencida', ipAddress: ip, userAgent: ua, outcome: 'DENIED' });
      }
      throw new UnauthorizedException('Sesión expirada o cuenta inactiva');
    }

    const newRaw = generateSecureToken(48);
    const newHash = hashToken(newRaw);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    const nextSession = await this.prisma.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${existing.userId} FOR UPDATE`;
      const updated = await tx.refreshSession.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date(), lastUsedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new UnauthorizedException('La sesión ya fue renovada o revocada');
      }
      const created = await tx.refreshSession.create({
        data: {
          userId: existing.userId,
          familyId: existing.familyId,
          tokenHash: newHash,
          ipAddress: ip,
          userAgent: ua,
          expiresAt,
        },
      });
      await tx.refreshSession.update({
        where: { id: existing.id },
        data: { replacedBySessionId: created.id },
      });
      return created;
    });

    const user = await this.loadAuthUser(existing.userId, nextSession.id);
    if (!user) throw new UnauthorizedException('Usuario no disponible');
    const accessToken = this.signAccessToken(user, nextSession.id);
    const csrfToken = generateSecureToken(32);
    this.setAuthCookies(res, accessToken, newRaw, csrfToken);

    return { user, csrfToken, accessToken };
  }

  async logout(rawToken: string | undefined, currentUser: AuthUser | undefined, req: Request, res: Response) {
    const ip = extractClientIp(req);
    const ua = extractUserAgent(req);
    let userId: string | undefined;
    let userEmail = currentUser?.email || '';
    let userName = currentUser?.fullName || '';

    if (typeof rawToken === 'string' && rawToken) {
      const session = await this.prisma.refreshSession.findUnique({
        where: { tokenHash: hashToken(rawToken) },
        include: { user: { select: { email: true, fullName: true, isActive: true } } },
      });
      if (session) {
        const revoked = await this.prisma.refreshSession.updateMany({
          where: { id: session.id, revokedAt: null, expiresAt: { gt: new Date() } },
          data: { revokedAt: new Date() },
        });
        if (revoked.count) {
          userId = session.userId;
          userEmail = session.user.email;
          userName = session.user.fullName;
        }
      }
    } else if (currentUser?.sessionId) {
      const revoked = await this.prisma.refreshSession.updateMany({
        where: { id: currentUser.sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { revokedAt: new Date() },
      });
      if (revoked.count) userId = currentUser.id;
    }

    this.clearAuthCookies(res);

    if (userId) {
      await this.audit.log({
        userId,
        userEmail,
        userName,
        action: 'LOGOUT',
        module: 'auth',
        entityId: userId,
        summary: `Cierre de sesión (${userEmail})`,
        ipAddress: ip,
        userAgent: ua,
        outcome: 'SUCCESS',
      });
    }

    return { ok: true };
  }

  async updateProfile(userId: string, d: { fullName?: string; phone?: string }, req: Request) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u) throw new UnauthorizedException('Usuario no encontrado');

    const fullName = d.fullName?.trim() || u.fullName;
    const phone = d.phone !== undefined ? d.phone.trim() : u.phone;

    await this.prisma.run(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { fullName, phone } });
      if (u.customerId) {
        await tx.customer.update({ where: { id: u.customerId }, data: { name: fullName, phone, whatsapp: phone } });
      }
    });

    const updated = await this.loadAuthUser(userId);
    await this.audit.log({
      user: updated,
      action: 'PROFILE_UPDATE',
      module: 'auth',
      entityId: userId,
      summary: `Actualización de perfil (${u.email})`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });
    return updated;
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    req: Request,
    res: Response,
  ) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u) throw new UnauthorizedException('Usuario no encontrado');

    const ok = await verifyPassword(u.passwordHash, currentPassword);
    if (!ok) {
      await this.audit.log({
        userId: u.id,
        userEmail: u.email,
        userName: u.fullName,
        action: 'PASSWORD_CHANGE_FAILED',
        module: 'auth',
        entityId: u.id,
        summary: `Intento fallido de cambio de contraseña (${u.email}): contraseña actual incorrecta`,
        ipAddress: extractClientIp(req),
        userAgent: extractUserAgent(req),
        outcome: 'FAILURE',
      });
      throw new BadRequestException('La contraseña actual es incorrecta');
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException('La nueva contraseña debe ser diferente a la contraseña actual');
    }

    validatePasswordStrength(newPassword, {
      email: u.email,
      username: u.username || undefined,
      fullName: u.fullName,
    });

    const newHash = await hashPassword(newPassword);
    const revoked = await this.prisma.run(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { resetHash: null, resetExpires: null, passwordHash: newHash, passwordChangedAt: new Date(), mustChangePassword: false },
      });
      return tx.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    this.clearAuthCookies(res);

    await this.audit.log({
      userId: u.id,
      userEmail: u.email,
      userName: u.fullName,
      action: 'PASSWORD_CHANGE',
      module: 'auth',
      entityId: u.id,
      summary: `Contraseña cambiada y ${revoked.count} sesión(es) revocada(s) (${u.email})`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });

    return { ok: true, sessionsRevoked: revoked.count, reauthRequired: true };
  }

  async listSessions(userId: string, currentSessionId?: string) {
    const rows = await this.prisma.refreshSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
    return rows.map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt.toISOString(),
      lastUsedAt: s.lastUsedAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      current: s.id === currentSessionId,
    }));
  }

  async revokeOwnSession(userId: string, sessionId: string, req: Request) {
    const s = await this.prisma.refreshSession.findUnique({ where: { id: sessionId } });
    if (!s || s.userId !== userId) throw new UnauthorizedException('Sesión no encontrada');
    await this.prisma.refreshSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      userId,
      action: 'SESSION_REVOKE',
      module: 'auth',
      entityId: sessionId,
      summary: 'Sesión revocada por el usuario',
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });
    return { ok: true };
  }

  async revokeOtherSessions(userId: string, currentSessionId: string | undefined, req: Request) {
    const res = await this.prisma.refreshSession.updateMany({
      where: { userId, revokedAt: null, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      userId,
      action: 'SESSIONS_REVOKE_OTHERS',
      module: 'auth',
      entityId: userId,
      summary: `Revocadas ${res.count} otra(s) sesión(es) activa(s)`,
      ipAddress: extractClientIp(req),
      userAgent: extractUserAgent(req),
    });
    return { ok: true, revokedCount: res.count };
  }
}
