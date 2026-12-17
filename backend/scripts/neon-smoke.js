// Prueba manual de login sobre la API real, únicamente en loopback, sin solicitar la clave en la terminal.
const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {Client}=require('pg');
const {endpoints,readSource}=require('./neon-install');
const {setTimeout:wait}=require('node:timers/promises');
const assert=require('node:assert/strict');
const result={date:new Date()};
const file='../backups/neon-smoke-'+Date.now()+'.json';
const save=()=>fs.writeFileSync(file,JSON.stringify(result,null,2),{mode:0o600});
let api;
async function run(){
  const pin=JSON.parse(fs.readFileSync('../backups/neon-plan.json'));
  const {pool}=endpoints(pin);
  const source=readSource(pin);
  const verify=spawnSync(process.execPath,['scripts/neon-install.js','--verify'],{stdio:'inherit'});
  assert.equal(verify.status,0);
  const work=fs.mkdtempSync('/tmp/vt-neon-api-');
  const web=fs.realpathSync('../frontend/dist');
  assert(fs.existsSync(web+'/index.html'));
  fs.symlinkSync(web,work+'/web');
  const origin='http://127.0.0.1:34917';
  const db=new Client({connectionString:pool.href,enableChannelBinding:true,connectionTimeoutMillis:10000});
  db.on('error',()=>{result.disconnected=true;});
  try {
    await db.connect();
    const {rows:[state]}=await db.query(`SELECT current_database()='neondb' AND current_user='neondb_owner' AS ok,
      (clock_timestamp() AT TIME ZONE 'UTC')::text AS started`,[]);
    assert(state.ok);
    const sample='data:image/jpeg;base64,/9j/2Q==';
    const {rows:[photos]}=await db.query(`SELECT
      (json_populate_record(NULL::"Product",json_build_object('photos',ARRAY[$1::text]))).photos AS product,
      (json_populate_record(NULL::"UsedTire",json_build_object('photos',ARRAY[$1::text]))).photos AS tire`,[sample]);
    assert.deepEqual(photos.product,[sample]);
    assert.deepEqual(photos.tire,[sample]);
    result.photoTypes=true;
    api=spawn(process.execPath,[path.resolve('dist/main.js')],{cwd:work,
      env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:'34917',NODE_ENV:'production',
        JWT_ACCESS_SECRET:randomBytes(48).toString('hex'),DATABASE_URL:pool.href,
        TZ:'America/La_Paz',SERVE_WEB:'true',ENABLE_SWAGGER:'true',COOKIE_SECURE:'false',
        CORS_ORIGINS:origin,APP_URL:origin},stdio:['ignore','pipe','ignore']});
    let listening=false;
    api.stdout.on('data',b=>{if(b.toString().includes('ViracochaTyres API:')) listening=true;});
    api.on('error',()=>{result.spawnError=true;});
    for(let i=0;i<120 && !listening && api.exitCode===null && !result.spawnError;i++) await wait(1000);
    assert(listening);
    const get=async route=>{
      const r=await fetch(origin+route,{signal:AbortSignal.timeout(15000),redirect:'follow'});
      assert.equal(r.status,200);
      return r;
    };
    assert((await (await get('/api/health/ready')).json()).ok);
    result.ready=true;
    assert((await (await get('/api/docs')).text()).includes('Swagger UI'));
    const spec=await (await get('/api/docs-json')).json();
    assert(spec.paths['/api/auth/login'].post);
    result.swaggerRoutes=Object.keys(spec.paths).length;
    assert.deepEqual(await (await get('/api/public/catalog')).json(),[]);
    result.emptyCatalog=true;
    assert((await (await get('/login')).text()).includes('id="root"'));
    assert.equal((await fetch(origin+'/api/auth/me')).status,401);
    result.protected=true;
    save();
    console.log('API y Swagger activos. Abre '+origin+'/login en una ventana privada.');
    console.log('Inicia sesión con el administrador existente y el CAPTCHA. Cierra sesión desde el menú. No registres operaciones.');
    for(let i=0;i<150;i++) {
      await wait(4000);
      assert(api.exitCode===null && !result.disconnected);
      const {rows}=await db.query(`SELECT action FROM "AuditLog" WHERE "userId"=$1
        AND "createdAt">=$2::timestamp AND "ipAddress"='127.0.0.1'
        AND action IN ('LOGIN_SUCCESS','LOGOUT') AND outcome='SUCCESS' ORDER BY "createdAt"`,
        [source.User[0].id,state.started]);
      if(rows.some(r=>r.action==='LOGIN_SUCCESS') && !result.login) {
        result.login=true;save();console.log('Ingreso verificado en Neon. Cierra sesión.');
      }
      if(result.login && rows.at(-1)?.action==='LOGOUT') {
        const {rows:[admin]}=await db.query('SELECT "passwordHash" FROM "User" WHERE id=$1',
          [source.User[0].id]);
        assert(admin.passwordHash===source.User[0].passwordHash);result.sameCredential=true;result.logout=true;
        console.log('Salida y conservación de credencial verificadas.');
        return;
      }
    }
    throw Error();
  } finally {
    if(api && api.exitCode===null) api.kill();
    await db.end();
  }
}
run().catch(()=>{result.incomplete=true;process.exitCode=1;console.error('Verificación incompleta. Revise el informe privado.');})
.finally(()=>{save();console.log('Informe',file);});
