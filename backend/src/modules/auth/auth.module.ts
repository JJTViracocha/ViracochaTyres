import { issueCaptcha } from './captcha';
import { Body, Header, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiResponse, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { Request, Response } from 'express';
import { SafeUuidPipe } from '../../common/security';
import { AuthService, JWT_SECRET } from './auth.service';
import { JwtModule } from '@nestjs/jwt';
import { AuthUser, CurrentUser, Public } from './auth.types';
import { CsrfGuard, JwtAuthGuard, PermissionsGuard } from './auth.guards';

export class ForgotDto {
  @IsEmail({}, { message: 'Correo inválido' }) email: string;
}

export class ResetDto {
  @IsString() @MinLength(40) @MaxLength(128) token: string;
  @IsString() @MinLength(10) @MaxLength(128) password: string;
}

export class LoginDto {
  @IsString() @MaxLength(80) captchaId: string;
  @Matches(/^\d{6}$/, { message: 'Ingrese los seis dígitos' }) answer: string;
  @MaxLength(254)
  @IsString()
  @MinLength(3, { message: 'Ingrese su correo o usuario' })
  identifier: string;

  @IsString()
  @MaxLength(128)
  @MinLength(1, { message: 'Ingrese su contraseña' })
  password: string;
}

export class RegisterClientDto {
  @IsString()
  @MinLength(3, { message: 'Ingrese su nombre completo' })
  fullName: string;

  @IsEmail({}, { message: 'Ingrese un correo electrónico válido' })
  email: string;

  @IsString()
  @Matches(/^\+?(?:[ -]*\d){7,15}$/, { message: 'Ingrese un teléfono o WhatsApp válido' })
  phone: string;

  @IsOptional()
  @IsString()
  nit?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsString()
  @MinLength(10, { message: 'La contraseña debe tener al menos 10 caracteres' })
  password: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  fullName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?(?:[ -]*\d){7,15}$/, { message: 'Ingrese un teléfono válido' })
  phone?: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Ingrese su contraseña actual' })
  currentPassword: string;

  @IsString()
  @MinLength(10, { message: 'La nueva contraseña debe tener al menos 10 caracteres' })
  newPassword: string;
}

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Get('captcha')
  @ApiOperation({ summary: 'Genera un desafío válido por dos minutos' })
  @ApiResponse({ status: 200, schema: { type: 'object', properties: { id: { type: 'string' }, image: { type: 'string' } } } })
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  captcha() { return issueCaptcha(); }

  @Public()
  @Post('forgot-password')
  @ApiOperation({ summary: 'Acepta la solicitud sin confirmar si existe el correo' })
  @ApiResponse({ status: 503, description: 'Servicio de recuperación sin configurar o esquema pendiente' })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes de recuperación' })
  @ApiResponse({ status: 202, schema: { type: 'object', properties: { ok: { type: 'boolean' } } } })
  @HttpCode(202)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  forgot(@Body() dto: ForgotDto, @Req() req: Request) { return this.auth.requestReset(dto.email, req); }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Consume el enlace y revoca las sesiones' })
  @ApiResponse({ status: 200, schema: { type: 'object', properties: { ok: { type: 'boolean' } } } })
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  reset(@Body() dto: ResetDto, @Req() req: Request) { return this.auth.resetPassword(dto.token, dto.password, req); }

  @Public()
  @Get('csrf')
  csrf(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return { csrfToken: this.auth.ensureCsrfCookie(req, res) };
  }

  @Public()
  @Post('login')
  @ApiResponse({ status: 400, description: 'Formulario o CAPTCHA inválido' })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  @ApiResponse({ status: 429, description: 'Límite temporal de solicitudes' })
  @ApiOperation({ summary: 'Inicia sesión y establece cookies de acceso, renovación y CSRF' })
  @ApiResponse({ status: 200, schema: { type: 'object', properties: { accessToken: { type: 'string' }, csrfToken: { type: 'string' }, user: { type: 'object' } } } })
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(dto.identifier, dto.password, dto.captchaId, dto.answer, req, res);
  }

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  register(@Body() dto: RegisterClientDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.registerClient(dto, req, res);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Rota vt_refresh y devuelve credenciales de la sesión nueva' })
  @ApiResponse({ status: 200, schema: { type: 'object', properties: { accessToken: { type: 'string' }, csrfToken: { type: 'string' }, user: { type: 'object' } } } })
  @ApiResponse({ status: 401, description: 'Sesión ausente, expirada o revocada' })
  @ApiResponse({ status: 403, description: 'Origen o CSRF inválido' })
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  refresh(@Body() body: { refreshToken?: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.vt_refresh || body?.refreshToken;
    return this.auth.refresh(raw, req, res);
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(
    @Body() body: { refreshToken?: string },
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = req.cookies?.vt_refresh || body?.refreshToken;
    return this.auth.logout(raw, user, req, res);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return { user };
  }

  @ApiBearerAuth()
  @Patch('profile')
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto, @Req() req: Request) {
    return this.auth.updateProfile(user.id, dto, req);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(200)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.changePassword(user.id, dto.currentPassword, dto.newPassword, req, res);
  }

  @ApiBearerAuth()
  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.auth.listSessions(user.id, user.sessionId);
  }

  @ApiBearerAuth()
  @Delete('sessions/:id')
  revokeSession(@CurrentUser() user: AuthUser, @Param('id', SafeUuidPipe) id: string, @Req() req: Request) {
    return this.auth.revokeOwnSession(user.id, id, req);
  }

  @ApiBearerAuth()
  @Post('sessions/revoke-others')
  @HttpCode(200)
  revokeOthers(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.auth.revokeOtherSessions(user.id, user.sessionId, req);
  }
}

@Module({
  imports: [JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: '15m' } })],
  controllers: [AuthController],
  providers: [AuthService, CsrfGuard, JwtAuthGuard, PermissionsGuard],
  exports: [AuthService, JwtModule, CsrfGuard, JwtAuthGuard, PermissionsGuard],
})
export class AuthModule {}
