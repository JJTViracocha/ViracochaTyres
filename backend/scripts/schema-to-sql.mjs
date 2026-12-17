// Genera el SQL inicial (equivalente a `prisma migrate diff --from-empty --to-schema`) a partir de schema.prisma.
// Uso: node scripts/schema-to-sql.mjs > prisma/migrations/<fecha>_init/migration.sql
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
const models = [...src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)].map((m) => ({ name: m[1], body: m[2] }));
const names = new Set(models.map((m) => m.name));
const SCALAR = { String: 'TEXT', Int: 'INTEGER', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP(3)', Json: 'JSONB', Decimal: 'DECIMAL(65,30)', Float: 'DOUBLE PRECISION' };
const tables = [], indexes = [], fks = [];
for (const m of models) {
  const cols = []; let pk = null;
  for (let line of m.body.split('\n')) {
    line = line.replace(/\/\/.*$/, '').trim(); if (!line) continue;
    if (line.startsWith('@@unique')) { const f = line.match(/\[(.*?)\]/)[1].split(',').map((s) => s.trim()); indexes.push(`CREATE UNIQUE INDEX "${m.name}_${f.join('_')}_key" ON "${m.name}"(${f.map((x) => `"${x}"`).join(', ')});`); continue; }
    if (line.startsWith('@@index')) { const f = line.match(/\[(.*?)\]/)[1].split(',').map((s) => s.trim()); indexes.push(`CREATE INDEX "${m.name}_${f.join('_')}_idx" ON "${m.name}"(${f.map((x) => `"${x}"`).join(', ')});`); continue; }
    const mm = line.match(/^(\w+)\s+(\w+)(\[\]|\?)?\s*(.*)$/); if (!mm) continue;
    const [, field, type, mod, rest] = mm;
    if (names.has(type)) {
      const rel = rest.match(/@relation\(fields:\s*\[(\w+)\],\s*references:\s*\[(\w+)\]/);
      if (rel) fks.push(`ALTER TABLE "${m.name}" ADD CONSTRAINT "${m.name}_${rel[1]}_fkey" FOREIGN KEY ("${rel[1]}") REFERENCES "${type}"("${rel[2]}") ON DELETE ${mod === '?' ? 'SET NULL' : 'RESTRICT'} ON UPDATE CASCADE;`);
      continue;
    }
    let sql = SCALAR[type]; if (!sql) throw new Error('Tipo no soportado: ' + type);
    const db = rest.match(/@db\.Decimal\((\d+),\s*(\d+)\)/); if (db) sql = `DECIMAL(${db[1]},${db[2]})`;
    const isList = mod === '[]'; if (isList) sql += '[]';
    let col = `    "${field}" ${sql}`;
    if (!isList && mod !== '?') col += ' NOT NULL';
    const d = rest.match(/@default\((.*?)\)\s*(?:@|$)/) || rest.match(/@default\((.*)\)/);
    if (d) { const v = d[1].trim(); if (v === 'now()') col += ' DEFAULT CURRENT_TIMESTAMP'; else if (/^uuid\(/.test(v)) {} else if (/^".*"$/.test(v)) col += ` DEFAULT '${v.slice(1, -1).replace(/'/g, "''")}'`; else col += ` DEFAULT ${v}`; }
    cols.push(col);
    if (/@id\b/.test(rest)) pk = field;
    if (/@unique\b/.test(rest)) indexes.push(`CREATE UNIQUE INDEX "${m.name}_${field}_key" ON "${m.name}"("${field}");`);
  }
  tables.push(`-- CreateTable\nCREATE TABLE "${m.name}" (\n${cols.join(',\n')},\n\n    CONSTRAINT "${m.name}_pkey" PRIMARY KEY ("${pk}")\n);\n`);
}
console.log(tables.join('\n') + '\n-- CreateIndex\n' + indexes.join('\n') + '\n\n-- AddForeignKey\n' + fks.join('\n') + '\n');
