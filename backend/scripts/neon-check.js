// Comprobación previa independiente de Nest. No inicializa RBAC ni ejecuta migraciones.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Client} = require('pg');
const {PrismaPg} = require('@prisma/adapter-pg');
const {PrismaClient} = require('../dist/generated/prisma/client');
process.chdir(path.resolve(__dirname,'..'));
process.umask(0o077);
const report = {date:new Date()};
const columns = `SELECT current_database() AS db, current_user AS usr,
  current_setting('server_version_num')::integer AS version,
  current_schema() AS schema, current_setting('transaction_read_only') AS ro,
  (SELECT count(*)::integer FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
    AND relkind IN ('r','p','v','m','f','S')) AS objects,
  (SELECT count(*)::integer FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public') AS routines,
  (SELECT count(*)::integer FROM pg_extension) AS extensions,
  (SELECT count(*)::integer FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND relkind='r' AND relname IN ('User','Role','Product','Sale')) AS matched,
  to_regclass('public._prisma_migrations') IS NOT NULL AS prisma,
  to_regclass('public._sql_migrations') IS NOT NULL AS legacy,
  has_schema_privilege('public','CREATE') AS can_create`;
function check(row,url) {
  if (row.db!==decodeURIComponent(url.pathname.slice(1)) || row.usr!==decodeURIComponent(url.username)
      || row.ro!=='on' || row.schema!=='public') throw Error();
  const {db,usr,ro,...safe}=row;
  return safe;
}
function config(url,remote) {
  return {host:url.hostname,port:Number(url.port||5432),database:decodeURIComponent(url.pathname.slice(1)),
    user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),
    ssl:remote?{rejectUnauthorized:true}:false,enableChannelBinding:remote,connectionTimeoutMillis:8000};
}
async function probe(label,url) {
  const remote=label!=='local';
  const cfg=config(url,remote);
  if(label==='pool') {
    const prisma=new PrismaClient({adapter:new PrismaPg(cfg)});
    try {
      return await prisma.$transaction(async tx=>{
        await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
        const [row]=await tx.$queryRawUnsafe(columns);
        return check(row,url);
      },{timeout:15000,maxWait:12000});
    } finally {await prisma.$disconnect();}
  }
  const client=new Client(cfg);
  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    const {rows:[row]}=await client.query(columns);
    return check(row,url);
  } finally {await client.end();}
}
async function run() {
  const local=new URL(require('dotenv').parse(fs.readFileSync('.env')).DATABASE_URL);
  if(!['localhost','127.0.0.1'].includes(local.hostname)||local.port!=='5434'||local.pathname!=='/viracochatyres') throw Error();
  const urls=fs.readFileSync('../claves','utf8').split(/\r?\n/).filter(s=>/^postgres(ql)?:\/\//.test(s)).map(s=>new URL(s));
  const neon=urls.find(u=>!u.hostname.includes('-pooler.')&&u.hostname.endsWith('.neon.tech'));
  const pool=urls.find(u=>u.hostname.includes('-pooler.')&&u.hostname.replace('-pooler.','.')===neon.hostname);
  if(urls.length!==2||!neon||!pool||neon.pathname!=='/neondb'||pool.pathname!==neon.pathname||
    pool.username!==neon.username||pool.port!==neon.port||urls.some(u=>!u.password||!u.username)) throw Error();
  for(const [label,url] of Object.entries({local,neon,pool})) {
    try { report[label]=await probe(label,url); }
    catch(e) {
      const codes=['EPERM','EAI_AGAIN','ENOTFOUND','ECONNREFUSED','ETIMEDOUT','28P01','3D000','P1001','P1000','P2028'];
      report[label]={error:codes.find(code=>[e.code,e.cause?.code,e.meta?.driverAdapterError?.cause?.originalCode].includes(code))||'CONEXION_O_IDENTIDAD'};
      process.exitCode=1;
    }
    console.log(label,report[label]);
  }
  if(report.neon.version && report.pool.version) {
    report.consistent=JSON.stringify(report.neon)===JSON.stringify(report.pool);
    if(!report.consistent) process.exitCode=1;
  }
  for(const source of ['local','neon']) {
    const state=report[source];
    if(!state.version) continue;
    if(state.matched!==4) {
      state.review=state.objects===0 && state.routines===0?'SIN_TABLAS_VISIBLES':'REVISAR_CONTENIDO';
      console.log(source,state.review);
      if(source==='local'||state.review==='REVISAR_CONTENIDO') process.exitCode=1;
      continue;
    }
    const inspect=spawnSync(process.execPath,['scripts/backup-verified.js',source,'--inspect'],{encoding:'utf8'});
    state.inspected=inspect.status===0;
    if(!state.inspected) {process.exitCode=1;continue;}
    state.counts=Object.fromEntries([...inspect.stdout.matchAll(/^(\w+) (\d+)$/gm)].map(m=>[m[1],Number(m[2])]));
    state.admin=inspect.stdout.includes('SUPERADMIN_OK');
    console.log(source,'cuenta y permisos verificados:',state.admin);
    if(!state.admin) process.exitCode=1;
    if(process.argv[2]!=='--backup') continue;
    const dump=spawnSync(process.execPath,['scripts/backup-verified.js',source,'--backup'],{encoding:'utf8'});
    const dir=dump.stdout.trim().split('Archivo verificado en ')[1];
    state.archive=dump.status===0 && !!dir;
    if(state.archive) {
      console.log('Respaldo privado de',source,dir);
      state.restore=spawnSync('bash',['../scripts/restore-drill.sh',dir],{stdio:'inherit'}).status===0;
    }
    if(!state.restore) process.exitCode=1;
  }
  fs.mkdirSync('../backups',{recursive:true,mode:0o700});
  const name='../backups/neon-check-'+Date.now()+'.json';
  fs.writeFileSync(name,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
  console.log('Informe privado',name);
}
run().catch(()=>{console.error('Revise configuración, destinos, permisos y disponibilidad de herramientas.');process.exitCode=1;});
