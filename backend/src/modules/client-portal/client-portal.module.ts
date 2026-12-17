import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';
import { QUOTATION_INC, SALE_INC, toCustomer, toQuotation, toReservation, toSale } from '../../common/mappers';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';

@Injectable()
export class ClientPortalService {
  constructor(private prisma: PrismaService) {}

  async summary(user: AuthUser) {
    if (!user.customerId) {
      return { customer: null, reservationsCount: 0, quotationsCount: 0, salesCount: 0 };
    }
    const [customer, reservationsCount, quotationsCount, salesCount] = await Promise.all([
      this.prisma.customer.findUnique({ where: { id: user.customerId } }),
      this.prisma.reservation.count({ where: { customerId: user.customerId } }),
      this.prisma.quotation.count({ where: { customerId: user.customerId } }),
      this.prisma.sale.count({ where: { customerId: user.customerId } }),
    ]);
    return {
      customer: customer ? toCustomer(customer) : null,
      reservationsCount,
      quotationsCount,
      salesCount,
    };
  }

  async myReservations(user: AuthUser) {
    if (!user.customerId) return [];
    const rows = await this.prisma.reservation.findMany({
      where: { customerId: user.customerId },
      orderBy: { date: 'desc' },
    });
    return rows.map(toReservation);
  }

  async myQuotations(user: AuthUser) {
    if (!user.customerId) return [];
    const rows = await this.prisma.quotation.findMany({
      where: { customerId: user.customerId },
      include: QUOTATION_INC,
      orderBy: { date: 'desc' },
    });
    return rows.map(toQuotation);
  }

  async mySales(user: AuthUser) {
    if (!user.customerId) return [];
    const rows = await this.prisma.sale.findMany({
      where: { customerId: user.customerId },
      include: SALE_INC,
      orderBy: { date: 'desc' },
    });
    // Nunca expone costos internos al cliente.
    return rows.map((s) => {
      const mapped = toSale(s);
      return {
        ...mapped,
        items: mapped.items.map(({ cost: _cost, ...rest }: any) => rest),
      };
    });
  }
}

@ApiTags('Portal de cliente')
@ApiBearerAuth()
@Controller('client')
export class ClientPortalController {
  constructor(private s: ClientPortalService) {}

  @Get('summary')
  @RequirePermissions('client_portal.view')
  summary(@CurrentUser() user: AuthUser) {
    return this.s.summary(user);
  }

  @Get('reservations')
  @RequirePermissions('client_portal.view')
  reservations(@CurrentUser() user: AuthUser) {
    return this.s.myReservations(user);
  }

  @Get('quotations')
  @RequirePermissions('client_portal.view')
  quotations(@CurrentUser() user: AuthUser) {
    return this.s.myQuotations(user);
  }

  @Get('sales')
  @RequirePermissions('client_portal.view')
  sales(@CurrentUser() user: AuthUser) {
    return this.s.mySales(user);
  }
}

@Module({
  controllers: [ClientPortalController],
  providers: [ClientPortalService],
})
export class ClientPortalModule {}
