// Alternativa a "prisma migrate deploy": aplica los archivos migration.sql de prisma/migrations con el driver pg.
// Registra lo aplicado en la tabla _sql_migrations y no vuelve a ejecutarlo. No borra datos.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: ['.env', '../.env'] });
const { Client } = require('pg');

(async () => {
  const dir = path.resolve(__dirname, '../prisma/migrations');
  const names = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'migration.sql'))).sort();
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const prismaManaged = (await c.query("SELECT to_regclass('public._prisma_migrations') AS t")).rows[0].t;
    if (prismaManaged) { console.log('[sql-migrations] La base ya es administrada por Prisma Migrate; no se aplica nada.'); return; }
    await c.query('CREATE TABLE IF NOT EXISTS _sql_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM _sql_migrations')).rows.map((r) => r.name));
    for (const n of names) {
      if (done.has(n)) continue;
      console.log('[sql-migrations] Aplicando', n);
      await c.query('BEGIN');
      try { await c.query(fs.readFileSync(path.join(dir, n, 'migration.sql'), 'utf8')); await c.query('INSERT INTO _sql_migrations(name) VALUES ($1)', [n]); await c.query('COMMIT'); }
      catch (e) { await c.query('ROLLBACK'); throw e; }
    }
    console.log('[sql-migrations] Estructura de la base de datos al día.');
  } finally { await c.end(); }
})().catch((e) => { console.error('[sql-migrations] Error:', e.message); process.exit(1); });
