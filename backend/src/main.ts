import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config({ path: ['.env', '../.env'] });
import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/security';
import { isOriginAllowed } from './modules/auth/auth.guards';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
  expressApp.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ limit: '5mb', extended: true }));

  if (process.env.SERVE_WEB === 'true') {
    const root = process.cwd() + '/web';
    app.use(express.static(root));
    expressApp.get(/^(?!\/api(?:\/|$)).*/, (_req: express.Request, res: express.Response) =>
      res.sendFile(root + '/index.html'));
  }
  app.setGlobalPrefix('api');

  app.enableCors({
    origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  });

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errs: ValidationError[]) =>
        new BadRequestException(
          errs.flatMap((e) => Object.values(e.constraints || { x: `${e.property} no es válido` })).join('. '),
        ),
    }),
  );

  const swaggerEnabled = process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true';
  if (swaggerEnabled) {
    const cfg = new DocumentBuilder()
      .setTitle('ViracochaTyres API')
      .setDescription('API REST segura del sistema de gestión comercial e inventario de ViracochaTyres')
      .setVersion('2.0')
      .addBearerAuth()
      .addCookieAuth('vt_access')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, cfg));
  }

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, process.env.HOST || '0.0.0.0');
  console.log(
    `ViracochaTyres API: http://localhost:${port}/api${swaggerEnabled ? `   ·   Swagger: http://localhost:${port}/api/docs` : ''}`,
  );
}
bootstrap();
