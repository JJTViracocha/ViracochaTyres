import { AssistantService } from './assistant';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length, Matches } from 'class-validator';
import { Body, HttpCode, Post, Controller, Get, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/auth.types';
import { DashboardService } from './dashboard.service';

export class QuestionDto {
  @IsString() @Length(3,240) @Matches(/\S/, {message:'Escriba una pregunta'}) question: string;
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller()
export class DashboardController {
  constructor(private s: DashboardService, private assistant: AssistantService) {}

  @Post('assistant/query')
  @HttpCode(200)
  @RequirePermissions('dashboard.view')
  @Throttle({default:{limit:15,ttl:60000}})
  @ApiOperation({summary:'Consulta local de solo lectura con permisos por tema'})
  @ApiResponse({status:400,description:'Pregunta no compatible o período inválido'})
  @ApiResponse({status:401,description:'Sesión inválida'})
  @ApiResponse({status:403,description:'Permisos insuficientes o CSRF inválido'})
  @ApiResponse({status:429,description:'Límite de consultas alcanzado'})
  @ApiOkResponse({schema:{type:'object',properties:{title:{type:'string'},detail:{type:'string'},rows:{type:'array',items:{type:'string'}}}}})
  ask(@Body() dto: QuestionDto, @CurrentUser() user: AuthUser) {
    return this.assistant.ask(dto.question, user);
  }
  @Get('dashboard/stats') @RequirePermissions('dashboard.view') stats(@CurrentUser() user: AuthUser) { return this.s.stats(user); }
  @Get('dashboard/notifications') @RequirePermissions('dashboard.view') notifications(@CurrentUser() user: AuthUser) { return this.s.notifications(user); }
  @Get('search') @RequirePermissions('dashboard.view') search(@Query('q') q: string, @CurrentUser() user: AuthUser) { return this.s.search(q, user); }
}
@Module({ controllers: [DashboardController], providers: [DashboardService, AssistantService] })
export class DashboardModule {}
