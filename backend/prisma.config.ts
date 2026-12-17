import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// La CLI admite conexión directa para migrar cuando la API usa un pool.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'ts-node --transpile-only prisma/seed.ts' },
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || 'postgresql://localhost/viracochatyres' },
});
