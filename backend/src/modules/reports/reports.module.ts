import { BadRequestException } from '@nestjs/common';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';
import { Controller, Get, Module, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { ReportsService } from './reports.service';

export class ReportQuery {
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsUUID() productId?: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() supplierId?: string;
}

@ApiTags('Reportes')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private s: ReportsService) {}
  @Get() @RequirePermissions('reports.view') defs(@CurrentUser() user: AuthUser) { return this.s.defs(user); }
  @Get(':id') @RequirePermissions('reports.view') run(@Param('id') id: string, @Query() q: ReportQuery, @CurrentUser() user: AuthUser) {
    if (q.from && q.to && q.from > q.to) throw new BadRequestException('La fecha inicial supera la final');
    return this.s.run(id, q, user);
  }
}
@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
