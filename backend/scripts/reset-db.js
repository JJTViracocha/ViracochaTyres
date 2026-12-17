/* DESTRUCTIVO: vacía todas las tablas y vuelve a cargar los datos de demostración. Requiere --yes. */
const { spawnSync } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '..');
process.chdir(root);
require('dotenv').config({ path: ['.env', '../.env'] });
const { Client } = require('pg');
if (!process.argv.includes('--yes')) {
  console.error('ADVERTENCIA: este comando BORRA todos los datos de la base y carga los datos de demostración.\nPara continuar ejecute:  npm run db:reset -- --yes');
  process.exit(1);
}
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const { rows } = await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT LIKE '\\_prisma%'");
  await c.query('TRUNCATE ' + rows.map((r) => `"${r.tablename}"`).join(', ') + ' RESTART IDENTITY CASCADE');
  await c.end();
  console.log('[reset] Tablas vaciadas. Cargando datos de demostración…');
  const r = spawnSync('npx', ['ts-node', '--transpile-only', 'prisma/seed.ts'], { stdio: 'inherit', shell: true, cwd: root });
  process.exit(r.status || 0);
})();
