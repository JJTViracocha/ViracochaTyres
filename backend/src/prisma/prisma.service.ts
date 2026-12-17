import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

export type Tx = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      // La recuperación es el único flujo que debe leer estos campos.
      omit: { user: { resetHash: true, resetExpires: true } },
    });
  }
  async onModuleInit() {
    await this.$connect();
    if (!(await this.hasRecoveryColumns())) {
      new Logger('PrismaService').warn(
        'Faltan columnas de recuperación en User. Revise DATABASE_URL y la migración 20261215010000_recovery antes de usar recuperación o cambios de contraseña.',
      );
    }
  }

  async hasRecoveryColumns(): Promise<boolean> {
    const [row] = await this.$queryRaw<{ ready: boolean }[]>`
      SELECT count(*) = 2 AS ready FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'User'
        AND column_name IN ('resetHash', 'resetExpires')`;
    return row.ready;
  }
  async onModuleDestroy() { await this.$disconnect(); }
  /** Transacción interactiva con tiempo suficiente para operaciones comerciales. */
  run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.$transaction(fn, { maxWait: 10000, timeout: 60000 });
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
