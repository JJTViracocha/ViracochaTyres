// Solo lectura. No ejecuta limpieza, restauración ni migraciones.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {Client} = require('pg');
const {createHash} = require('node:crypto');
const source = process.argv[2];
process.umask(0o077);
async function main() {
  if (!['local','neon'].includes(source)) throw Error();
  let url;
  if (source==='local') {
    const env=require('dotenv').parse(fs.readFileSync('.env'));
    url=new URL(env.DATABASE_URL);
    if (!['localhost','127.0.0.1'].includes(url.hostname)) throw Error();
  } else {
    const urls=fs.readFileSync('../claves','utf8').split(/\r?\n/).filter(l=>/^postgres(ql)?:\/\//.test(l)).map(l=>new URL(l));
    const direct=urls.filter(x=>x.hostname.endsWith('.neon.tech')&&!x.hostname.includes('-pooler.'));
    if(direct.length!==1) throw Error();
    url=direct[0];
    if(!urls.some(x=>x.hostname.replace('-pooler.','.')===url.hostname && x.hostname.includes('-pooler.') &&
        x.pathname===url.pathname && x.username===url.username)) throw Error();
  }
  const database=decodeURIComponent(url.pathname.slice(1));
  if(!/^[\w.-]+$/.test(database)) throw Error();
  const config={user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),
    database,host:url.hostname,port:Number(url.port||5432),connectionTimeoutMillis:6000,
    enableChannelBinding:source==='neon',ssl:source==='neon'?{rejectUnauthorized:true}:false};
  const client=new Client(config);
  try {
    await client.connect();
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows:[r]}=await client.query(`SELECT current_database() AS db, current_schema() AS schema,
      (SELECT count(*) FROM pg_database WHERE NOT datistemplate) AS databases,
      (SELECT count(*) FROM information_schema.tables WHERE table_schema='public'
       AND table_name IN ('User','Role','AuditLog','Product','UsedTire','StockLevel','Sale','Purchase','Customer','Setting')) AS matched`);
    console.log('PostgreSQL', (await client.query('SHOW server_version_num')).rows[0].server_version_num,
      'tablas reconocidas', Number(r.matched));
    if(r.db!==database || r.schema!=='public' || Number(r.matched)!==10) throw Error();
    const {rows}=await client.query(`SELECT id FROM "Role" WHERE code='SUPERADMIN'`);
    if(rows.length!==1) throw Error();
    console.log('Esquema reconocido. Bases visibles sin plantillas:',Number(r.databases));
    if (process.argv[3]==='--inspect') {
      const {rows:[admin]}=await client.query(`SELECT COUNT(*)=1 AS cuenta,
        bool_and(u."isActive") AS activa,
        bool_and(u."fullName"='Administrador Principal') AS nombre,
        bool_and(length(u."passwordHash")>0) AS credencial,
        bool_and((SELECT count(*) FROM "RolePermission" rp WHERE rp."roleId"=r.id)
          =(SELECT count(*) FROM "Permission")) AS permisos
        FROM "User" u JOIN "UserRole" ur ON u.id=ur."userId"
        JOIN "Role" r ON r.id=ur."roleId"
        WHERE u.email='admin@viracochatyres.com' AND r.code='SUPERADMIN'`);
      console.log('Verificación SUPERADMIN',admin);
      if(Object.values(admin).every(v=>v===true)) console.log('SUPERADMIN_OK');
      const tables = fs.readFileSync('prisma/schema.prisma','utf8');
      for (const [,name] of tables.matchAll(/^model (\w+) \{/gm)) {
        const result=await client.query('SELECT count(*) AS n FROM public."'+name+'"');
        console.log(name,result.rows[0].n);
      }
      const {rows:[objects]}=await client.query(`SELECT
        (SELECT count(*) FROM information_schema.triggers WHERE trigger_schema='public') AS triggers,
        (SELECT count(*) FROM information_schema.sequences WHERE sequence_schema='public') AS secuencias,
        (SELECT count(*) FROM information_schema.routines WHERE routine_schema='public') AS rutinas,
        (SELECT count(*) FROM pg_extension) AS extensiones,
        (SELECT count(*) FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace) AS relaciones`);
      console.log(objects);
      return;
    }
    if (process.argv[3]!=='--backup') return;
    const proof=await require('./backup-proof')(client);
    const {rows:[{snapshot}]}=await client.query('SELECT pg_export_snapshot() AS snapshot');
    const root=fs.realpathSync(os.homedir());
    if ((root+'/').startsWith(fs.realpathSync('..')+'/')) throw Error();
    const dir=fs.mkdtempSync(path.join(root,'vt-private-backup-'));
    const file=path.join(dir,'database.dump');
    const env={PATH:process.env.PATH, HOME:root,PGHOST:config.host,PGPORT:String(config.port),
      PGUSER:config.user,PGPASSWORD:config.password,PGDATABASE:database,PGCONNECT_TIMEOUT:'10',
      PGSSLMODE:source==='neon'?'verify-full':'prefer'};
    if(source==='neon') Object.assign(env,{PGSSLROOTCERT:'system',PGCHANNELBINDING:'require'});
    const run=(exe,args)=>execFileSync(exe,args,{env,stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024});
    run('pg_dump',['--snapshot='+snapshot,'-Fc','-f',file]);
    if (!fs.statSync(file).size) throw Error();
    const toc=run('pg_restore',['--list',file]).toString();
    for (const table of ['User','Product','UsedTire','StockLevel','Sale','Purchase']) {
      if (!toc.includes('TABLE DATA public '+table+' ')) throw Error();
    }
    run('pg_restore',['--file=/dev/null',file]);
    const hash=createHash('sha256');
    for await(const chunk of fs.createReadStream(file)) hash.update(chunk);
    fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({date:new Date(),source,
      schema:r.schema,database,proof,sha256:hash.digest('hex'),archiveVerified:true}),{mode:0o600});
    console.log('Archivo verificado en',dir);
  } finally {await client.end();}
}
main().catch(e=>{console.error('Sin respaldo verificado. Estado:', ['EPERM','EAI_AGAIN','ECONNREFUSED','ENOTFOUND'].includes(e.code)?e.code:'revisar destino, estructura o herramientas');process.exitCode=1;});
