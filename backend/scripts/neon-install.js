// Instalación única autorizada para el destino y respaldo fijados en backups/neon-plan.json.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {Client} = require('pg');
const {PrismaPg} = require('@prisma/adapter-pg');
const {PrismaClient} = require('../dist/generated/prisma/client');
const {isDeepStrictEqual} = require('node:util');
process.chdir(path.resolve(__dirname,'..'));
process.umask(0o077);
const hash = value => createHash('sha256').update(value).digest('hex');
const email = 'admin@viracochatyres.com';
const amounts = {Role:9,Permission:36,RolePermission:139,User:1,UserRole:1,Category:5,Brand:16};
const models = [...fs.readFileSync('prisma/schema.prisma','utf8').matchAll(/^model (\w+) \{/gm)].map(m=>m[1]);
const report = {date:new Date(),mode:process.argv[2]};
function requireOk(ok) { if (!ok) throw Error('Control de integridad'); }
function stage(name) { report.stage=name; console.log(name); }
const quote = name => {requireOk(/^\w+$/.test(name)); return '"'+name+'"';};
function migrations() {
  const base='prisma/migrations/';
  const names=fs.readdirSync(base).filter(n=>/^\d+_/.test(n)).sort();
  requireOk(names.length===4);
  return names.map(name=>[name,hash(fs.readFileSync(base+name+'/migration.sql'))]);
}
function history(rows) {
  requireOk(rows.length===4 && rows.every(r=>r.finished_at && !r.rolled_back_at && Number(r.applied_steps_count)>0));
  requireOk(isDeepStrictEqual(rows.map(r=>[r.migration_name,r.checksum]).sort(),migrations()));
}
function readSource(pin) {
  const home=require('node:os').homedir();
  const matches=fs.readdirSync(home,{withFileTypes:true})
    .filter(dir=>dir.isDirectory() && /^vt-private-backup-[a-zA-Z0-9]+$/.test(dir.name))
    .map(dir=>path.join(home,dir.name))
    .filter(dir=>{
      try { return JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))).sha256===pin.archive; }
      catch { return false; }
    });
  requireOk(matches.length===1);
  const file=path.join(matches[0],'database.dump');
  const stat=fs.lstatSync(file);
  requireOk(stat.isFile() && stat.uid===process.getuid() && !(stat.mode&0o077));
  const archive=fs.readFileSync(file);
  requireOk(hash(archive)===pin.archive);
  // Los datos se leen como texto en memoria. Ninguna sentencia del archivo se ejecuta.
  const raw=execFileSync('pg_restore',['--data-only','--file=-',file],{
    encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:4*1024*1024
  });
  const source={};
  for(const [,table,columns,block] of raw.matchAll(/^COPY public\."?(\w+)"? \(([^\n]+)\) FROM stdin;\n([\s\S]*?)^\\\.\n/gm)) {
    if(!Object.hasOwn(amounts,table) && table!=='_prisma_migrations') continue;
    const keys=columns.replaceAll('"','').split(', ');
    source[table]=block.trimEnd().split('\n').map(line=>{
      const fields=line.split('\t');
      requireOk(fields.length===keys.length);
      return Object.fromEntries(keys.map((k,i)=>{
        const value=fields[i];
        if(value==='\\N') return [k,null];
        requireOk(!value.includes('\\'));
        return [k,value];
      }));
    });
  }
  history(source._prisma_migrations);
  delete source._prisma_migrations;
  const admins=source.User.filter(u=>u.email===email);
  requireOk(admins.length===1);
  const admin=admins[0];
  requireOk(admin.isActive==='t' && admin.fullName==='Administrador Principal' && !admin.customerId &&
    admin.passwordHash.startsWith('$argon2id$') && admin.mustChangePassword==='f');
  // Mantener identidad, credencial y fechas. Los campos de sesión, bloqueo y recuperación usan defaults.
  source.User=[Object.fromEntries(['id','email','username','fullName','phone','passwordHash','isActive',
    'mustChangePassword','passwordChangedAt','createdAt','updatedAt'].map(k=>[k,admin[k]]))];
  source.UserRole=source.UserRole.filter(r=>r.userId===admin.id);
  for(const [table,n] of Object.entries(amounts)) requireOk(source[table].length===n);
  const role=source.Role.find(r=>r.code==='SUPERADMIN');
  requireOk(source.UserRole[0].roleId===role.id && !source.UserRole[0].assignedBy);
  requireOk(source.Permission.every(p=>source.RolePermission.some(r=>r.roleId===role.id && r.permissionId===p.id)));
  requireOk([...source.Category,...source.Brand].every(r=>r.active==='t'));
  const {ALL_PERMISSIONS,ROLE_DEFINITIONS}=require('../dist/common/security');
  requireOk(ROLE_DEFINITIONS.length===9 && ALL_PERMISSIONS.length===36);
  for (const def of ROLE_DEFINITIONS) {
    const role=source.Role.find(r=>r.code===def.code);
    const codes=source.RolePermission.filter(r=>r.roleId===role.id)
      .map(r=>source.Permission.find(p=>p.id===r.permissionId).code).sort();
    requireOk(isDeepStrictEqual(codes,[...def.permissions].sort()));
  }
  report.selected=amounts;
  return source;
}
function endpoints(pin) {
  const urls=fs.readFileSync('../claves','utf8').split(/\r?\n/).filter(l=>/^postgres(ql)?:\/\//.test(l)).map(l=>new URL(l));
  requireOk(urls.length===2);
  const direct=urls.find(u=>!u.hostname.includes('-pooler.'));
  const pool=urls.find(u=>u.hostname.includes('-pooler.'));
  for(const u of [direct,pool]) {
    requireOk(u.hostname.endsWith('.neon.tech') && hash(u.hostname.replace('-pooler.','.'))===pin.host &&
      u.username==='neondb_owner' && u.pathname==='/neondb' && (!u.port||u.port==='5432') && !!u.password &&
      u.searchParams.get('channel_binding')==='require' && ['require','verify-full'].includes(u.searchParams.get('sslmode')));
    u.search='?sslmode=verify-full&channel_binding=require';
  }
  return {direct,pool};
}
function config(u) {
  return {host:u.hostname,port:5432,database:'neondb',user:'neondb_owner',password:decodeURIComponent(u.password),
    ssl:{rejectUnauthorized:true},enableChannelBinding:true,connectionTimeoutMillis:12000};
}
const identity=`SELECT current_database()='neondb' AND current_user='neondb_owner'
 AND current_schema()='public' AND current_setting('server_version_num')::int BETWEEN 180000 AND 189999
 AND has_schema_privilege('public','CREATE') AS ok,
 (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND relkind IN ('r','p','v','m','S','f')) AS objects,
 (SELECT count(*)::int FROM pg_proc WHERE pronamespace='public'::regnamespace) AS routines`;
async function pooled(url,source,empty) {
  const prisma=new PrismaClient({adapter:new PrismaPg(config(url))});
  try {
    await prisma.$transaction(async tx=>{
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      const [row]=await tx.$queryRawUnsafe(identity);
      requireOk(row.ok && row.objects===(empty?0:39) && !row.routines);
      if(!empty) {
        const admin=await tx.user.findUnique({where:{email},select:{id:true,passwordHash:true,isActive:true}});
        requireOk(admin?.isActive && admin.id===source.User[0].id && admin.passwordHash===source.User[0].passwordHash);
        requireOk(await tx.category.count()===5 && await tx.brand.count()===16 && await tx.product.count()===0);
      }
    },{maxWait:15000,timeout:25000});
  } finally {await prisma.$disconnect();}
}
async function schema(db) {
  const info=(await db.query(identity)).rows[0];
  requireOk(info.ok && info.objects===39 && info.routines===0);
  history((await db.query('SELECT * FROM public._prisma_migrations')).rows);
  const controls=(await db.query(`SELECT
    count(*) FILTER (WHERE contype='f' AND convalidated)::int AS fk,
    count(*) FILTER (WHERE contype='c' AND convalidated)::int AS checks,
    (SELECT count(*)::int FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
      WHERE c.relnamespace='public'::regnamespace AND indisvalid AND NOT indisprimary) AS indexes,
    (SELECT count(*)::int FROM information_schema.columns WHERE table_schema='public'
      AND table_name IN ('Product','UsedTire') AND column_name='photos' AND udt_name='_text') AS photos
    FROM pg_constraint WHERE connamespace='public'::regnamespace`)).rows[0];
  requireOk(controls.fk===38 && controls.checks===16 && controls.indexes===47 && controls.photos===2);
  report.schema=controls;
}
async function counts(db,loaded,allowEvents=false) {
  requireOk(models.length===38);
  const rows=(await db.query(models.map(t=>'SELECT \''+t+'\' AS name, count(*)::int AS n FROM public.'+quote(t)).join(' UNION ALL '))).rows;
  requireOk(rows.every(r=>(allowEvents && ['RefreshSession','AuditLog'].includes(r.name)) ||
    r.n===(loaded?(amounts[r.name]||0):0)));
}
async function transfer(db,source,write) {
  for(const table of Object.keys(amounts)) {
    const rows=source[table], keys=Object.keys(rows[0]);
    const params=rows.flatMap(row=>keys.map(k=>row[k]));
    const values=rows.map((_,i)=>'('+keys.map((_,j)=>'$'+(1+i*keys.length+j)).join(',')+')').join(',');
    const name='public.'+quote(table);
    if(write) {
      await db.query('INSERT INTO '+name+' ('+keys.map(quote).join(',')+') VALUES '+values,params);
    }
    // Comparación tipada en PostgreSQL. No devuelve datos ni hashes a la consola.
    const json=JSON.stringify(rows);
    const matches=await db.query('SELECT count(*)::int AS n FROM '+name+' t JOIN json_populate_recordset(NULL::'+name+',$1::json) s ON '+
      keys.map(k=>'t.'+quote(k)+' IS NOT DISTINCT FROM s.'+quote(k)).join(' AND '),[json]);
    requireOk(matches.rows[0].n===amounts[table]);
  }
  await counts(db,true,!write);
  if (!write) {
    const {rows:[events]}=await db.query('SELECT (SELECT count(*)::int FROM "RefreshSession") AS sessions,(SELECT count(*)::int FROM "AuditLog") AS audit');
    report.securityEvents=events;
  }
  const {rows:[admin]}=await db.query('SELECT "resetHash" IS NULL AND "resetExpires" IS NULL AND "failedLoginAttempts"=0 AND "lockedUntil" IS NULL AS ok FROM public."User"');
  requireOk(admin.ok);
}
async function main() {
  requireOk(['--plan','--check','--apply-207','--verify'].includes(report.mode));
  stage('Validar respaldo, migraciones, catálogos y RBAC');
  const pin=JSON.parse(fs.readFileSync('../backups/neon-plan.json'));
  const source=readSource(pin);
  const {direct,pool}=endpoints(pin);
  console.log('207 filas seleccionadas. Destino fijado, neondb, esquema public.');
  if(report.mode==='--plan') return;
  const apply=report.mode==='--apply-207', verify=report.mode==='--verify';
  stage('Identidad directa de Neon');
  const db=new Client(config(direct));
  try {
    await db.connect();
    const row=(await db.query(identity)).rows[0];
    requireOk(row.ok && !row.routines && row.objects===(verify?39:0));
    if(!verify) {
      stage('Validar conexión agrupada y destino vacío');
      await pooled(pool,source,true);
      if(!apply) return;
      const lock=await db.query('SELECT pg_try_advisory_lock(876234011) AS ok');
      requireOk(lock.rows[0].ok);
      const again=(await db.query(identity)).rows[0];
      requireOk(again.ok && !again.objects && !again.routines);
      stage('Aplicar cuatro migraciones por conexión directa');
      const cli=new URL(direct);
      cli.searchParams.set('sslmode','require');
      cli.searchParams.set('sslaccept','strict');
      execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy'],{
        env:{PATH:process.env.PATH,HOME:process.env.HOME,DATABASE_URL:cli.href,DIRECT_URL:cli.href,
          PRISMA_HIDE_UPDATE_MESSAGE:'1'},stdio:'ignore',timeout:180000});
      report.deployed=true;
    }
    stage('Validar esquema, historial y restricciones');
    await db.query(apply?'BEGIN ISOLATION LEVEL SERIALIZABLE':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await schema(db);
    if(apply) {
      await db.query("SET LOCAL lock_timeout='10s'");
      await db.query('LOCK TABLE '+models.map(t=>'public.'+quote(t)).join(',')+' IN SHARE ROW EXCLUSIVE MODE');
      await counts(db,false);
    }
    stage(apply?'Cargar 207 filas en una transacción':'Comparar los datos persistidos');
    await transfer(db,source,apply);
    await db.query('COMMIT');
    report.committed=apply;
    stage('Reabrir por Prisma agrupado y verificar persistencia');
    await pooled(pool,source,false);
    report.persisted=true;
  } finally {await db.end();}
}
if(require.main===module) main().then(()=>{report.ok=true;console.log('Comprobación finalizada:',report.mode);})
.catch(e=>{
  report.ok=false;
  report.error=['EAI_AGAIN','EPERM','ENOTFOUND','ETIMEDOUT','28P01','23505','23503','40001'].includes(e.code)?e.code:'CONTROL_FALLIDO';
  console.error('Detenido:',report.error,'No repetir la carga sin revisar el estado.');
  process.exitCode=1;
}).finally(()=>{
  const file='../backups/neon-install-'+Date.now()+'.json';
  fs.writeFileSync(file,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
  console.log('Informe privado',file);
});
module.exports={readSource,transfer,models,amounts,counts,endpoints};
