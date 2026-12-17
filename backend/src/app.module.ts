import { HealthController } from './health';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.service';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CsrfGuard, JwtAuthGuard, PermissionsGuard } from './modules/auth/auth.guards';
import { UsersModule } from './modules/users/users.module';
import { ClientPortalModule } from './modules/client-portal/client-portal.module';
import { SettingsModule } from './modules/settings/settings.module';
import { ProductsModule } from './modules/products/products.module';
import { UsedTiresModule } from './modules/used-tires/used-tires.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PurchasesModule } from './modules/purchases/purchases.module';
import { SalesModule } from './modules/sales/sales.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { FinanceModule } from './modules/finance/finance.module';
import { ReportsModule } from './modules/reports/reports.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PublicModule } from './modules/public/public.module';

@Module({
  controllers: [HealthController],
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 180 }]),
    PrismaModule,
    AuditModule,
    AuthModule,
    UsersModule,
    ClientPortalModule,
    SettingsModule,
    ProductsModule,
    UsedTiresModule,
    WarehousesModule,
    InventoryModule,
    ContactsModule,
    PaymentsModule,
    PurchasesModule,
    SalesModule,
    ReservationsModule,
    QuotationsModule,
    FinanceModule,
    ReportsModule,
    DashboardModule,
    PublicModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
