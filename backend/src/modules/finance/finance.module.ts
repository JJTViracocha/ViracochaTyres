import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { toCashMovement, toExpense } from '../../common/mappers';
import { cashBalance, cashMove, currentSession } from '../../common/stock';
import { fmtDT, n, parseDT, r2 } from '../../common/util';
import { extractClientIp, extractUserAgent, SafeUuidPipe } from '../../common/security';
import { AuditService } from '../audit/audit.module';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

export class CashOpenDto { @IsNumber() @Min(0) opening: number }
export class ExpenseDto {
  @IsString() @MinLength(3) concept: string; @IsString() category: string; @IsString() date: string;
  @IsNumber() @Min(0.01) amount: number; @IsOptional() @IsString() doc?: string; @IsOptional() @IsString() notes?: string;
}
export class ManualDto { @IsIn(['Ingreso', 'Egreso']) type: 'Ingreso' | 'Egreso'; @IsString() concept: string; @IsNumber() @Min(0.01) amount: number }

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  async expenses() { return (await this.prisma.expense.findMany({ orderBy: { date: 'desc' } })).map(toExpense); }
  async createExpense(d: ExpenseDto, actor?: AuthUser, req?: Request) {
    const e = await this.prisma.run(async (tx) => {
      const e = await tx.expense.create({ data: { concept: d.concept, category: d.category, date: parseDT(d.date), amount: d.amount, doc: d.doc || '', notes: d.notes || '' } });
      await cashMove(tx, { type: 'Egreso', concept: `Gasto: ${e.concept}`, amount: d.amount, source: 'Gasto', date: e.date, expenseId: e.id });
      return e;
    });
    if (actor) await this.audit.log({ user: actor, action: 'EXPENSE_CREATE', module: 'finance', entityId: e.id, summary: `Gasto registrado: ${e.concept} (Bs ${r2(d.amount).toFixed(2)})`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return toExpense(e);
  }
  async removeExpense(id: string, actor?: AuthUser, req?: Request) {
    let concept = '';
    await this.prisma.run(async (tx) => {
      const e = await tx.expense.findUnique({ where: { id } }); if (!e) throw new NotFoundException('Gasto no encontrado');
      concept = e.concept;
      if (!e.active) return;
      if (!(await tx.expense.updateMany({ where: { id, active: true }, data: { active: false } })).count) throw new BadRequestException('El gasto ya fue anulado');
      await cashMove(tx, { type: 'Ingreso', concept: `Reverso de gasto: ${e.concept}`, amount: n(e.amount), source: 'Reverso de gasto' });
    });
    if (actor) await this.audit.log({ user: actor, action: 'EXPENSE_DEACTIVATE', module: 'finance', entityId: id, summary: `Gasto revertido: ${concept}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return { ok: true };
  }
  async cash() {
    const { session, income, expense, balance } = await this.prisma.run((tx) => cashBalance(tx));
    const [movements, closed] = await Promise.all([this.prisma.cashMovement.findMany({ where: { sessionId: session.id }, include: { session: true }, orderBy: { date: 'desc' } }), this.prisma.cashSession.findMany({ where: { closedAt: { not: null } }, orderBy: { number: 'desc' } })]);
    return {
      open: session.isOpen, opening: n(session.opening), openedAt: fmtDT(session.openedAt), session: session.number, income, expense, balance, movements: movements.map((m) => toCashMovement(m)),
      history: closed.map((s) => ({ session: s.number, openedAt: fmtDT(s.openedAt), closedAt: fmtDT(s.closedAt), opening: n(s.opening), closing: n(s.closing) })),
    };
  }
  async allMovements() { return (await this.prisma.cashMovement.findMany({ include: { session: true }, orderBy: { date: 'desc' } })).map((m) => toCashMovement(m)); }
  async open(opening: number, actor?: AuthUser, req?: Request) {
    await this.prisma.run(async (tx) => {
      const s = await currentSession(tx); if (s.isOpen) throw new BadRequestException('La caja ya está abierta');
      if (!(opening >= 0)) throw new BadRequestException('Monto de apertura inválido');
      await tx.cashSession.update({ where: { id: s.id }, data: { isOpen: true, opening, openedAt: new Date() } });
    });
    if (actor) await this.audit.log({ user: actor, action: 'CASH_OPEN', module: 'finance', summary: `Caja abierta con saldo inicial Bs ${r2(opening).toFixed(2)}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.cash();
  }
  async close(actor?: AuthUser, req?: Request) {
    let closedBalance = 0;
    await this.prisma.run(async (tx) => {
      const { session, balance } = await cashBalance(tx); if (!session.isOpen) throw new BadRequestException('La caja ya está cerrada');
      closedBalance = balance;
      await tx.cashSession.update({ where: { id: session.id }, data: { isOpen: false, closedAt: new Date(), closing: balance } });
      await tx.cashSession.create({ data: { number: session.number + 1, opening: balance, isOpen: false } });
    });
    if (actor) await this.audit.log({ user: actor, action: 'CASH_CLOSE', module: 'finance', summary: `Caja cerrada con saldo Bs ${r2(closedBalance).toFixed(2)}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.cash();
  }
  async manual(d: ManualDto, actor?: AuthUser, req?: Request) {
    await this.prisma.run(async (tx) => {
      const { session, balance } = await cashBalance(tx);
      if (!session.isOpen) throw new BadRequestException('Abra la caja para registrar movimientos');
      if (d.type === 'Egreso' && d.amount > balance + 0.001) throw new BadRequestException('El egreso supera el saldo disponible en caja');
      await cashMove(tx, { type: d.type, concept: d.concept || `${d.type} manual`, amount: r2(d.amount), source: 'Manual' });
    });
    if (actor) await this.audit.log({ user: actor, action: 'CASH_MANUAL', module: 'finance', summary: `Movimiento manual de caja (${d.type}): Bs ${r2(d.amount).toFixed(2)} — ${d.concept}`, ipAddress: req ? extractClientIp(req) : '', userAgent: req ? extractUserAgent(req) : '' });
    return this.cash();
  }
}

@ApiTags('Finanzas')
@ApiBearerAuth()
@Controller()
export class FinanceController {
  constructor(private s: FinanceService) {}
  @Get('expenses') @RequirePermissions('finance.read') expenses() { return this.s.expenses(); }
  @Post('expenses') @RequirePermissions('finance.write') create(@Body() d: ExpenseDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.createExpense(d, actor, req); }
  @Delete('expenses/:id') @RequirePermissions('finance.write') remove(@Param('id', SafeUuidPipe) id: string, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.removeExpense(id, actor, req); }
  @Get('cash') @RequirePermissions('finance.read') cash() { return this.s.cash(); }
  @Get('cash/movements') @RequirePermissions('finance.read') movements() { return this.s.allMovements(); }
  @Post('cash/open') @RequirePermissions('finance.write') open(@Body() b: CashOpenDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.open(Number(b?.opening), actor, req); }
  @Post('cash/close') @RequirePermissions('finance.write') close(@CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.close(actor, req); }
  @Post('cash/manual') @RequirePermissions('finance.write') manual(@Body() d: ManualDto, @CurrentUser() actor: AuthUser, @Req() req: Request) { return this.s.manual(d, actor, req); }
}
@Module({ controllers: [FinanceController], providers: [FinanceService], exports: [FinanceService] })
export class FinanceModule {}
