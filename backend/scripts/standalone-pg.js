// Transporte exclusivo de pruebas sin sockets para PostgreSQL --single (salida C).
// Solo fixtures controladas. Nunca lee DATABASE_URL ni usa un clúster existente.
const { mkdtempSync, readFileSync, readdirSync } = require('node:fs');
const { execFileSync, spawn } = require('node:child_process');
const pg = require('pg');

async function standalone() {
  const work = mkdtempSync('/tmp/vt-login-');
  const data = work + '/data';
  execFileSync('initdb', ['-D', data, '--locale=C', '-E', 'UTF8', '--auth-local=peer', '--auth-host=reject'], {stdio:'ignore'});
  require('node:fs').appendFileSync(data+'/postgresql.conf',
    "\nlisten_addresses = ''\nunix_socket_directories = '"+work+"'\nunix_socket_permissions = 0700\n");
  const migrations = 'prisma/migrations';
  const sql = name => readFileSync(migrations + '/' + name + '/migration.sql', 'utf8');
  const names = readdirSync(migrations).filter(n => /^\d+_/.test(n)).sort();
  const recovery = names.indexOf('20261215010000_recovery');
  if (recovery < 1) throw Error('Falta migración de recuperación');
  const args = ['--single', '-j', '-D', data, '-c', 'log_error_verbosity=verbose', '-c', 'timezone=UTC', 'postgres'];
  const child = spawn('sh', ['-c', 'exec postgres "$@" 2>&1', 'pg', ...args]);
  let buffer = '';
  const queue = [];
  child.stdout.setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    while (buffer.includes('backend> ')) {
      const end = buffer.indexOf('backend> ');
      const output = buffer.slice(0,end);
      buffer = buffer.slice(end + 9);
      queue.shift()?.(output);
    }
  });
  const prompt = () => new Promise(resolve => queue.push(resolve));
  await prompt();
  async function execute(text) {
    const result = prompt();
    child.stdin.write(text.trim().replace(/;$/, '') + ';\n\n');
    const output = await result;
    const error = output.match(/ERROR:\s+(\w{5}):\s+(.+?)(?: at character \d+)?\n/);
    if (error) {
      const message = error[1] === '42703' ? error[2] : 'Error SQL aislado';
      throw Object.assign(new Error(message), { severity:'ERROR', code:error[1] });
    }
    return output;
  }

  for (const name of names.slice(0,recovery)) {
    for (const stmt of sql(name).split(/;\s*\n\s*\n/)) {
      if (stmt.trim()) await execute(stmt);
    }
  }
  // El adaptador PrismaPg recibe las columnas y OID de PostgreSQL igual que con pg.
  const pool = new pg.Pool();
  pool.connect = async () => pool;
  pool.release = () => {};
  pool.query = async ({ text, values, types }) => {
    let statement = text.replace(/\$(\d+)/g, (_, i) => {
      const v = values[Number(i)-1];
      if (v == null) return 'NULL';
      if (typeof v === 'number') return String(v);
      if (Array.isArray(v)) return pg.escapeLiteral(require('pg/lib/utils').prepareValue(v));
      return pg.escapeLiteral(v instanceof Date ? v.toISOString() : String(v));
    });
    if (/^(UPDATE|INSERT|DELETE) /i.test(statement) && !/ RETURNING /i.test(statement)) statement += ' RETURNING 1';
    const parts = (await execute(statement)).split('\t----');
    const fields = [...parts[0].matchAll(/\d+: (.*?)\t\(typeid = (\d+)/g)]
      .map(m => ({ name:m[1], dataTypeID:Number(m[2]) }));
    const rows = parts.slice(1,-1).map(part => {
      const row = fields.map(() => null);
      for (const m of part.matchAll(/\t *(\d+): .*? = "(.*)"\t\(typeid = (\d+)/g)) {
        row[Number(m[1])-1] = types.getTypeParser(Number(m[3]),'text')(m[2]);
      }
      return row;
    });
    return { fields, rows, rowCount:rows.length };
  };
  return { pool, work, migrate: async () => {
    for (const name of names.slice(recovery)) await execute(sql(name));
  }, close: () => child.stdin.end() };
}
module.exports = { standalone };
