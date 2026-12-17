import { Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsIn, IsBoolean, IsEmail, IsOptional, IsString, MinLength, Matches, ValidateIf } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { PAYMENT_INC, PURCHASE_INC, SALE_INC, toCustomer, toPayment, toPurchase, toReturn, toSale, toSupplier } from '../../common/mappers';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

class ContactBase {
  @IsOptional() @IsString() nit?: string; @IsOptional() @Matches(/^$|^\+?(?:[ -]*\d){6,15}$/, { message: 'Use de 6 a 15 dígitos para el teléfono o WhatsApp' }) phone?: string; @IsOptional() @Matches(/^$|^\+?(?:[ -]*\d){6,15}$/, { message: 'Use de 6 a 15 dígitos para el teléfono o WhatsApp' }) whatsapp?: string;
  @ValidateIf((o) => o.email !== undefined && o.email !== '') @IsEmail({}, { message: 'Correo no válido' }) email?: string;
  @IsOptional() @IsString() address?: string; @IsOptional() @IsString() city?: string; @IsOptional() @IsString() notes?: string; @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() type?: string;
}
export class CustomerDto extends ContactBase { @IsString() @MinLength(2) name: string }
export class UpdateCustomerDto extends ContactBase { @IsOptional() @IsString() @MinLength(2) name?: string }
export class SupplierDto extends ContactBase { @IsString() @MinLength(2) name: string; @IsOptional() @IsString() contact?: string; @IsOptional() @IsString() country?: string }
export class UpdateSupplierDto extends ContactBase { @IsOptional() @IsString() @MinLength(2) name?: string; @IsOptional() @IsString() contact?: string; @IsOptional() @IsString() country?: string }

export class ContactFilter {
  @IsOptional() @IsIn(['true', 'false', 'all']) active?: string;
}

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async customers(active = 'true') { return (await this.prisma.customer.findMany({ where: active === 'all' ? {} : { active: active === 'true' }, orderBy: { name: 'asc' } })).map(toCustomer); }
  async customer(id: string) { const c = await this.prisma.customer.findUnique({ where: { id } }); if (!c) throw new NotFoundException('Cliente no encontrado'); return toCustomer(c); }
  async createCustomer(d: CustomerDto, actor?: AuthUser, req?: Request) {
    const c = await this.prisma.customer.create({ data: d as any });
    if (actor) await this.audit.log({ user: actor, action: 'CUSTOMER_CREATE', module: 'customers', entityId: c.id, summary: `Cliente creado: ${c.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toCustomer(c);
  }
  async updateCustomer(id: string, d: UpdateCustomerDto, actor?: AuthUser, req?: Request) {
    await this.customer(id);
    const c = await this.prisma.customer.update({ where: { id }, data: d as any });
    if (actor) await this.audit.log({ user: actor, action: 'CUSTOMER_UPDATE', module: 'customers', entityId: id, summary: `Cliente actualizado: ${c.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toCustomer(c);
  }
  async setCustomerActive(id: string, active: boolean, actor?: AuthUser, req?: Request) {
    await this.customer(id);
    const c = await this.prisma.customer.update({ where: { id }, data: { active } });
    if (actor) await this.audit.log({ user: actor, action: active ? 'CUSTOMER_RESTORE' : 'CUSTOMER_DEACTIVATE', module: 'customers', entityId: id, summary: `Cliente ${active ? 'reactivado' : 'desactivado'}: ${c.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toCustomer(c);
  }
  async customerHistory(id: string) {
    await this.customer(id);
    const [sales, payments, returns] = await Promise.all([
      this.prisma.sale.findMany({ where: { customerId: id }, include: SALE_INC, orderBy: { date: 'desc' } }),
      this.prisma.payment.findMany({ where: { partyId: id }, include: PAYMENT_INC, orderBy: { date: 'desc' } }),
      this.prisma.saleReturn.findMany({ where: { sale: { customerId: id } }, include: { sale: true }, orderBy: { date: 'desc' } }),
    ]);
    return { sales: sales.map(toSale), payments: payments.map(toPayment), returns: returns.map(toReturn) };
  }

  async suppliers(active = 'true') { return (await this.prisma.supplier.findMany({ where: active === 'all' ? {} : { active: active === 'true' }, orderBy: { name: 'asc' } })).map(toSupplier); }
  async supplier(id: string) { const c = await this.prisma.supplier.findUnique({ where: { id } }); if (!c) throw new NotFoundException('Proveedor no encontrado'); return toSupplier(c); }
  async createSupplier(d: SupplierDto, actor?: AuthUser, req?: Request) {
    const s = await this.prisma.supplier.create({ data: d as any });
    if (actor) await this.audit.log({ user: actor, action: 'SUPPLIER_CREATE', module: 'suppliers', entityId: s.id, summary: `Proveedor creado: ${s.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toSupplier(s);
  }
  async updateSupplier(id: string, d: UpdateSupplierDto, actor?: AuthUser, req?: Request) {
    await this.supplier(id);
    const s = await this.prisma.supplier.update({ where: { id }, data: d as any });
    if (actor) await this.audit.log({ user: actor, action: 'SUPPLIER_UPDATE', module: 'suppliers', entityId: id, summary: `Proveedor actualizado: ${s.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toSupplier(s);
  }
  async setSupplierActive(id: string, active: boolean, actor?: AuthUser, req?: Request) {
    await this.supplier(id);
    const s = await this.prisma.supplier.update({ where: { id }, data: { active } });
    if (actor) await this.audit.log({ user: actor, action: active ? 'SUPPLIER_RESTORE' : 'SUPPLIER_DEACTIVATE', module: 'suppliers', entityId: id, summary: `Proveedor ${active ? 'reactivado' : 'desactivado'}: ${s.name}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toSupplier(s);
  }
  async supplierHistory(id: string) {
    await this.supplier(id);
    const [purchases, payments] = await Promise.all([
      this.prisma.purchase.findMany({ where: { supplierId: id }, include: PURCHASE_INC, orderBy: { date: 'desc' } }),
      this.prisma.payment.findMany({ where: { partyId: id }, include: PAYMENT_INC, orderBy: { date: 'desc' } }),
    ]);
    return { purchases: purchases.map(toPurchase), payments: payments.map(toPayment) };
  }
}

@ApiTags('Clientes')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(private s: ContactsService) {}
  @Get() @RequirePermissions('customers.read')
  @ApiQuery({ name: 'active', required: false, enum: ['true','false','all'] })
  list(@Query() filter: ContactFilter) { return this.s.customers(filter.active); }
  @Get(':id') @RequirePermissions('customers.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.customer(id); }
  @Get(':id/history') @RequirePermissions('customers.read') history(@Param('id', SafeUuidPipe) id: string) { return this.s.customerHistory(id); }
  @Post() @RequirePermissions('customers.write') create(@Body() d: CustomerDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.createCustomer(d, actor, req); }
  @Patch(':id') @RequirePermissions('customers.write') update(@Param('id', SafeUuidPipe) id: string, @Body() d: UpdateCustomerDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.updateCustomer(id, d, actor, req); }
  @Delete(':id') @RequirePermissions('customers.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setCustomerActive(id, false, actor, req); }
  @Post(':id/restore') @RequirePermissions('customers.write') restore(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setCustomerActive(id, true, actor, req); }
}

@ApiTags('Proveedores')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private s: ContactsService) {}
  @Get() @RequirePermissions('suppliers.read')
  @ApiQuery({ name: 'active', required: false, enum: ['true','false','all'] })
  list(@Query() filter: ContactFilter) { return this.s.suppliers(filter.active); }
  @Get(':id') @RequirePermissions('suppliers.read') get(@Param('id', SafeUuidPipe) id: string) { return this.s.supplier(id); }
  @Get(':id/history') @RequirePermissions('suppliers.read') history(@Param('id', SafeUuidPipe) id: string) { return this.s.supplierHistory(id); }
  @Post() @RequirePermissions('suppliers.write') create(@Body() d: SupplierDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.createSupplier(d, actor, req); }
  @Patch(':id') @RequirePermissions('suppliers.write') update(@Param('id', SafeUuidPipe) id: string, @Body() d: UpdateSupplierDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.updateSupplier(id, d, actor, req); }
  @Delete(':id') @RequirePermissions('suppliers.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setSupplierActive(id, false, actor, req); }
  @Post(':id/restore') @RequirePermissions('suppliers.write') restore(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.setSupplierActive(id, true, actor, req); }
}

@Module({ controllers: [CustomersController, SuppliersController], providers: [ContactsService], exports: [ContactsService] })
export class ContactsModule {}
void ConflictException;
