#!/usr/bin/env bash
# Prueba local sin red. Solo usa un clúster temporal recién inicializado.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d /tmp/vt-report.XXXXXXXX)
echo "Directorio de prueba: $work"
initdb -D "$work/data" --locale=C -E UTF8 -A trust >/dev/null
{
  for migration in backend/prisma/migrations/*/migration.sql; do
    cat "$migration"
    printf '\n\n'
  done
  cat <<SQL
BEGIN;
INSERT INTO "Customer" (id,name) VALUES ('qa','Cliente QA');
UPDATE "Customer" SET active=false WHERE id='qa';
INSERT INTO "Sale" (id,number,date,"dueDate","customerId","warehouseId",total,paid,returned)
VALUES ('v','VT-QA',now(),now(),'qa','w',150,50,10);
COPY (SELECT json_build_object('sales',json_agg(to_jsonb(s) || jsonb_build_object('items','[]'::json)), 'customers',(SELECT json_agg(c) FROM "Customer" c WHERE NOT active)) FROM "Sale" s) TO '$work/data.json';
ROLLBACK;

SQL
} | postgres --single -j -D "$work/data" postgres >"$work/sql.log" 2>&1
if grep -E 'ERROR:|FATAL:' "$work/sql.log"; then exit 1; fi
frontend/node_modules/.bin/esbuild frontend/src/utils/pdf.ts --bundle --platform=node --packages=external --outfile="$work/pdf.cjs"
NODE_PATH="$PWD/frontend/node_modules" node - "$work" <<'JS'
const work = process.argv[2];
const { buildReport } = require('./backend/dist/modules/reports/reports.service');
const { dashboardStats } = require('./backend/dist/modules/dashboard/dashboard.service');
const assert = require('node:assert/strict');
const data = {products:[], usedTires:[], ...require(work + '/data.json')};
assert.equal(data.customers[0].active, false);
const report = buildReport('ventas',data,{});
assert.equal(report.totals[5],140);
assert.equal(report.totals[7],90);
const stats = dashboardStats({ ...data, products:[], purchases:[], usedTires:[], expenses:[],
  reservations:[], movements:[], inquiries:[], payments:[] });
assert.equal(stats.monthly.at(-1).Ventas,140);
process.chdir(work);
require(work + '/pdf.cjs').exportReportPdf(report,'Prueba local').catch(e => {console.error(e);process.exitCode=1});
JS
pdfinfo "$work"/*.pdf | grep Pages
pdftotext "$work"/*.pdf "$work/text.txt"
grep -F 'VT-QA' "$work/text.txt"
grep -F 'Cliente QA' "$work/text.txt"
