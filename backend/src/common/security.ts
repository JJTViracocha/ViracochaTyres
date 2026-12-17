import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  PipeTransform,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import type { Request, Response } from 'express';

// Hash dummy Argon2id para evitar enumeración de usuarios por diferencia de tiempo (timing attack).
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHR2aXJhY29jaGE$1w2x3y4z5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2';

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password123',
  'password123!',
  'admin123',
  'admin1234',
  'admin12345',
  'admin123!',
  'admin@1234',
  'qwerty123',
  'qwertyuiop',
  'letmein123',
  'welcome123',
  'changeme123',
  'viracocha',
  'viracocha123',
  'viracocha123!',
  'viracochatyres',
  'viracochatyres123',
  'superadmin',
  'superadmin123',
  'bolivia123',
  'lapaz12345',
  'abc123456!',
  'p@ssw0rd123',
]);

export interface PermissionSeed {
  code: string;
  module: string;
  name: string;
  description: string;
}

export const ALL_PERMISSIONS: PermissionSeed[] = [
  { code: 'dashboard.view', module: 'Dashboard', name: 'Ver dashboard', description: 'Acceso al resumen ejecutivo e indicadores' },
  { code: 'products.read', module: 'Productos', name: 'Ver productos', description: 'Consultar productos, categorías y marcas' },
  { code: 'products.write', module: 'Productos', name: 'Gestionar productos', description: 'Crear, editar y desactivar productos, categorías y marcas' },
  { code: 'used_tires.read', module: 'Llantas usadas', name: 'Ver llantas usadas', description: 'Consultar llantas usadas VT-LLU y fichas técnicas' },
  { code: 'used_tires.write', module: 'Llantas usadas', name: 'Gestionar llantas usadas', description: 'Registrar, editar, cambiar estado y desactivar llantas usadas' },
  { code: 'warehouses.read', module: 'Almacenes', name: 'Ver almacenes', description: 'Consultar depósitos, sectores y ubicaciones' },
  { code: 'warehouses.write', module: 'Almacenes', name: 'Gestionar almacenes', description: 'Crear, editar y desactivar depósitos, sectores y ubicaciones' },
  { code: 'inventory.read', module: 'Inventario', name: 'Ver inventario', description: 'Consultar existencias y movimientos de inventario' },
  { code: 'inventory.adjust', module: 'Inventario', name: 'Ajustar inventario', description: 'Realizar entradas y salidas manuales de inventario' },
  { code: 'inventory.transfer', module: 'Inventario', name: 'Transferir inventario', description: 'Registrar transferencias entre depósitos' },
  { code: 'purchases.read', module: 'Compras', name: 'Ver compras', description: 'Consultar compras e importaciones' },
  { code: 'purchases.write', module: 'Compras', name: 'Gestionar compras', description: 'Registrar compras, recepciones y anulaciones' },
  { code: 'sales.read', module: 'Ventas', name: 'Ver ventas', description: 'Consultar ventas, devoluciones y garantías' },
  { code: 'sales.write', module: 'Ventas', name: 'Gestionar ventas', description: 'Registrar ventas, devoluciones, revisiones, garantías y anulaciones' },
  { code: 'quotations.read', module: 'Cotizaciones', name: 'Ver cotizaciones', description: 'Consultar cotizaciones comerciales' },
  { code: 'quotations.write', module: 'Cotizaciones', name: 'Gestionar cotizaciones', description: 'Crear, editar, aprobar, anular y convertir cotizaciones' },
  { code: 'reservations.read', module: 'Reservas', name: 'Ver reservas', description: 'Consultar reservas de productos y llantas' },
  { code: 'reservations.write', module: 'Reservas', name: 'Gestionar reservas', description: 'Crear, confirmar, cancelar y convertir reservas' },
  { code: 'payments.read', module: 'Pagos y recibos', name: 'Ver pagos y recibos', description: 'Consultar cobros, pagos y recibos emitidos' },
  { code: 'payments.write', module: 'Pagos y recibos', name: 'Registrar pagos', description: 'Registrar cobros a clientes y pagos a proveedores' },
  { code: 'finance.read', module: 'Finanzas y caja', name: 'Ver caja y gastos', description: 'Consultar sesiones de caja, movimientos y gastos' },
  { code: 'finance.write', module: 'Finanzas y caja', name: 'Operar caja y gastos', description: 'Abrir/cerrar caja, movimientos manuales y registrar/anular gastos' },
  { code: 'customers.read', module: 'Clientes', name: 'Ver clientes', description: 'Consultar clientes e historial comercial' },
  { code: 'customers.write', module: 'Clientes', name: 'Gestionar clientes', description: 'Crear, editar y desactivar clientes' },
  { code: 'suppliers.read', module: 'Proveedores', name: 'Ver proveedores', description: 'Consultar proveedores e historial de compras' },
  { code: 'suppliers.write', module: 'Proveedores', name: 'Gestionar proveedores', description: 'Crear, editar y desactivar proveedores' },
  { code: 'inquiries.read', module: 'Consultas web', name: 'Ver consultas web', description: 'Consultar mensajes enviados desde el sitio público' },
  { code: 'inquiries.write', module: 'Consultas web', name: 'Atender consultas web', description: 'Marcar consultas web como atendidas' },
  { code: 'reports.view', module: 'Reportes', name: 'Generar reportes', description: 'Consultar y exportar reportes PDF autorizados' },
  { code: 'settings.read', module: 'Configuración', name: 'Ver configuración', description: 'Consultar datos comerciales de la empresa' },
  { code: 'settings.write', module: 'Configuración', name: 'Editar configuración', description: 'Modificar datos de la empresa y condiciones comerciales' },
  { code: 'users.read', module: 'Seguridad y usuarios', name: 'Ver usuarios', description: 'Consultar cuentas, roles y sesiones activas' },
  { code: 'users.write', module: 'Seguridad y usuarios', name: 'Gestionar usuarios', description: 'Crear, editar, activar/desactivar usuarios y revocar sesiones' },
  { code: 'roles.manage', module: 'Seguridad y usuarios', name: 'Administrar roles y permisos', description: 'Modificar la matriz de permisos de roles' },
  { code: 'audit.read', module: 'Auditoría', name: 'Ver auditoría', description: 'Consultar bitácora de eventos y seguridad' },
  { code: 'client_portal.view', module: 'Portal cliente', name: 'Portal del cliente', description: 'Ver perfil, reservas, cotizaciones y compras propias' },
];

export const ROLE_DEFINITIONS: {
  code: string;
  name: string;
  description: string;
  permissions: string[];
}[] = [
  {
    code: 'SUPERADMIN',
    name: 'Superadministrador',
    description: 'Control total del sistema, usuarios, roles, permisos y configuración crítica.',
    permissions: ALL_PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'ADMIN',
    name: 'Administrador',
    description: 'Administración general del negocio, operaciones, reportes, usuarios y auditoría.',
    permissions: ALL_PERMISSIONS.map((p) => p.code).filter((c) => c !== 'roles.manage'),
  },
  {
    code: 'VENDEDOR',
    name: 'Vendedor',
    description: 'Atención comercial: clientes, cotizaciones, reservas, ventas y consultas web.',
    permissions: [
      'dashboard.view',
      'products.read',
      'used_tires.read',
      'warehouses.read',
      'inventory.read',
      'customers.read',
      'customers.write',
      'quotations.read',
      'quotations.write',
      'reservations.read',
      'reservations.write',
      'sales.read',
      'sales.write',
      'payments.read',
      'inquiries.read',
      'inquiries.write',
      'reports.view',
    ],
  },
  {
    code: 'INVENTARIO',
    name: 'Encargado de inventario',
    description: 'Gestión de productos, llantas usadas, existencias, depósitos, transferencias y recepción de compras.',
    permissions: [
      'dashboard.view',
      'products.read',
      'products.write',
      'used_tires.read',
      'used_tires.write',
      'warehouses.read',
      'warehouses.write',
      'inventory.read',
      'inventory.adjust',
      'inventory.transfer',
      'purchases.read',
      'purchases.write',
      'suppliers.read',
      'reports.view',
    ],
  },
  {
    code: 'CAJERO',
    name: 'Cajero',
    description: 'Cobros, pagos, emisión de recibos, apertura/cierre de caja y registro de gastos.',
    permissions: [
      'dashboard.view',
      'sales.read',
      'purchases.read',
      'reservations.read',
      'customers.read',
      'suppliers.read',
      'payments.read',
      'payments.write',
      'finance.read',
      'finance.write',
      'reports.view',
    ],
  },
  {
    code: 'GERENTE',
    name: 'Gerente',
    description: 'Supervisión comercial y financiera sin edición de documentos.',
    permissions: ['dashboard.view','products.read','used_tires.read','warehouses.read','inventory.read',
      'purchases.read','sales.read','quotations.read','reservations.read','payments.read','finance.read',
      'customers.read','suppliers.read','inquiries.read','reports.view'],
  },
  {
    code: 'CONTADOR',
    name: 'Contador',
    description: 'Conciliación de operaciones, recibos y caja en modo consulta.',
    permissions: ['dashboard.view','finance.read','payments.read','sales.read','purchases.read',
      'customers.read','suppliers.read','reports.view'],
  },
  {
    code: 'AUDITOR',
    name: 'Auditor',
    description: 'Consulta de eventos y trazabilidad sin administración ni acceso financiero.',
    permissions: ['dashboard.view','audit.read'],
  },
  {
    code: 'CLIENTE',
    name: 'Cliente registrado',
    description: 'Acceso al sitio público y consulta de su perfil, reservas, cotizaciones y compras propias.',
    permissions: ['client_portal.view'],
  },
];

export const ADMIN_PANEL_ROLES = ['SUPERADMIN', 'ADMIN', 'VENDEDOR', 'INVENTARIO', 'CAJERO', 'GERENTE', 'CONTADOR', 'AUDITOR'];

export function validatePasswordStrength(
  password: string,
  ctx?: { email?: string; username?: string; fullName?: string },
) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw new BadRequestException('La contraseña debe tener entre 10 y 128 caracteres');
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new BadRequestException(
      'La contraseña debe incluir mayúsculas, minúsculas, números y al menos un carácter especial',
    );
  }
  const lower = password.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, '');
  if (COMMON_WEAK_PASSWORDS.has(lower) || COMMON_WEAK_PASSWORDS.has(compact)) {
    throw new BadRequestException('La contraseña elegida es demasiado común o comprometida; utilice una más segura');
  }
  if (ctx?.email) {
    const local = ctx.email.split('@')[0]?.toLowerCase();
    if (local && local.length >= 3 && lower.includes(local)) {
      throw new BadRequestException('La contraseña no debe contener parte de su correo electrónico');
    }
  }
  if (ctx?.username && ctx.username.trim().length >= 3 && lower.includes(ctx.username.trim().toLowerCase())) {
    throw new BadRequestException('La contraseña no debe contener su nombre de usuario');
  }
  if (ctx?.fullName) {
    const parts = ctx.fullName.toLowerCase().split(/\s+/).filter((p) => p.length >= 4);
    if (parts.some((p) => lower.includes(p))) {
      throw new BadRequestException('La contraseña no debe contener su nombre o apellido');
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export async function dummyPasswordVerify(password: string): Promise<void> {
  try {
    await argon2.verify(DUMMY_ARGON2_HASH, password);
  } catch {
    // Intencional: solo iguala el tiempo de respuesta cuando el usuario no existe.
  }
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function extractClientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 64);
}

export function extractUserAgent(req: Request): string {
  return String(req.headers['user-agent'] || '').slice(0, 240);
}

const SENSITIVE_KEY = /password|pass|token|secret|jwt|cookie|csrf|authorization|hash/i;

export function sanitizeMetadata(input: unknown, depth = 0): any {
  if (input === null || input === undefined) return input;
  if (depth > 4) return '[truncado]';
  if (Array.isArray(input)) return input.slice(0, 25).map((x) => sanitizeMetadata(x, depth + 1));
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (SENSITIVE_KEY.test(k)) {
        out[k] = '[REDACTADO]';
      } else {
        out[k] = sanitizeMetadata(v, depth + 1);
      }
    }
    return out;
  }
  if (typeof input === 'string' && input.length > 500) return input.slice(0, 500) + '…';
  return input;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class SafeUuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value || !UUID_REGEX.test(value)) {
      throw new BadRequestException('Identificador no válido');
    }
    return value;
  }
}

// Nunca serializar mensajes Prisma, argumentos SQL, cabeceras o cuerpos de solicitud.
export function safeDiagnostic(error: unknown): string {
  const e = error as { code?: unknown; stack?: unknown; meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } } };
  const codes = [e?.code, e?.meta?.driverAdapterError?.cause?.originalCode]
    .filter(c => typeof c === 'string' && /^(P[0-9]{4}|[0-9A-Z]{5}|ECONNREFUSED|ETIMEDOUT|ENOTFOUND)$/.test(c));
  const frames = typeof e?.stack === 'string' ? e.stack.split('\n')
    .map(line => line.match(/^\s+at (?:async )?([\w.$]+) \(.*[\\/](?:src|dist)[\\/]([\w./\\-]+\.[jt]s:\d+:\d+)\)$/))
    .filter(Boolean).slice(0, 6).map(m => m![1] + ' (' + m![2] + ')') : [];
  return [...codes, ...frames].join(' | ') || 'sin código ni traza local';
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Error interno del servidor';
    let error = 'Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resp = exception.getResponse();
      if (typeof resp === 'string') {
        message = resp;
      } else if (resp && typeof resp === 'object') {
        const obj = resp as Record<string, any>;
        message = obj.message || exception.message;
        error = obj.error || error;
      }
    } else if (exception && typeof exception === 'object') {
      const e = exception as any;
      if (e.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        message = 'Ya existe un registro con los mismos datos únicos';
      } else if (e.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = 'Registro no encontrado';
      } else if (e.code === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Referencia no válida o registro en uso';
      } else {
        const route = req.route?.path || 'ruta desconocida';
        this.logger.error(`Error en ${req.method} ${route} | ${safeDiagnostic(e)}`);
        if (e.code === 'P2022' || e.code === 'P2021') {
          status = HttpStatus.SERVICE_UNAVAILABLE;
          message = 'Servicio temporalmente no disponible';
          this.logger.error('Esquema incompatible. Revise DATABASE_URL y las migraciones pendientes.');
        }
      }
    }

    res.status(status).json({
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: req.path,
    });
  }
}
