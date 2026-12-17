#!/usr/bin/env bash
# Solo archivos de procedencia comprobada. Utiliza un clúster nuevo sin red.
set -euo pipefail
umask 077
archive=$(realpath "${1:?Indique el directorio privado del respaldo}")
test -s "$archive/database.dump"
node - "$archive" <<'JS'
const fs=require('node:fs'),crypto=require('node:crypto');
const dir=process.argv[2];
const manifest=JSON.parse(fs.readFileSync(dir+'/manifest.json'));
const hash=crypto.createHash('sha256');
fs.createReadStream(dir+'/database.dump').on('data',b=>hash.update(b)).on('end',()=>{
  if (!manifest.archiveVerified || manifest.sha256!==hash.digest('hex')) process.exitCode=1;
});
JS
work=$(mktemp -d /tmp/vt-restore.XXXXXXXX)
unset PGSERVICE PGHOSTADDR PGOPTIONS PGSERVICEFILE PGPASSWORD PGDATABASE PGPORT PGUSER PGHOST
export PGHOST="$work" PGDATABASE=postgres PGUSER="$(id -un)"
initdb -D "$work/data" --auth-local=peer --auth-host=reject --locale=C -E UTF8 >"$work/init.log" 2>&1
pg_ctl -D "$work/data" -l "$work/server.log" -o "-h '' -k $work" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -m fast -w stop >/dev/null' EXIT
pg_restore -h "$work" -d postgres --single-transaction --exit-on-error --no-owner --no-privileges "$archive/database.dump" 2>"$work/restore.log"
psql -X -h "$work" -d postgres -v ON_ERROR_STOP=1 -At 2>"$work/check.log" <<'SQL' | grep -qx t
SELECT count(*)=1 AND bool_and(u."isActive") AND bool_and(length(u."passwordHash")>0)
FROM "User" u JOIN "UserRole" ur ON ur."userId"=u.id JOIN "Role" r ON r.id=ur."roleId"
WHERE u.email='admin@viracochatyres.com' AND r.code='SUPERADMIN';
SQL
node "$(dirname "$0")/../backend/scripts/backup-proof.js" "$archive"
printf 'Restauración aislada y presencia del administrador verificadas. Directorio privado %s\n' "$work"
