// Mantener el gestor de migraciones original. No se cargan datos de ejemplo.
require('dotenv').config({ path: ['.env', '../.env'] });
const { Client } = require('pg');
const { spawnSync } = require('node:child_process');

async function migrate() {
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  let state;
  try {
    const result = await db.query(`SELECT to_regclass('public._prisma_migrations') AS prisma,
      to_regclass('public._sql_migrations') AS legacy, to_regclass('public."Product"') AS product`);
    state = result.rows[0];
  } finally {
    await db.end();
  }
  if ((state.prisma && state.legacy) || (state.product && !state.prisma && !state.legacy)) {
    throw new Error('Historial ambiguo. Revisar migraciones antes de continuar.');
  }
  const args = state.legacy ? ['scripts/apply-sql-migrations.js'] : ['node_modules/prisma/build/index.js', 'migrate', 'deploy'];
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
migrate().catch(e => { console.error(e.code || 'Revise la conexión e historial de migraciones'); process.exitCode = 1; });
