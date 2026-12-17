// Ejecutar en proceso independiente. Solo PostgreSQL temporal, sin puertos ni correo.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { IncomingMessage, ServerResponse } = require('node:http');
const { Duplex } = require('node:stream');
const { PrismaPg } = require('@prisma/adapter-pg');
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { standalone } = require('./standalone-pg');
process.env.JWT_ACCESS_SECRET = crypto.randomBytes(48).toString('hex');
process.env.DATABASE_URL = 'postgresql://invalid.invalid/isolated';
const { AppModule } = require('../dist/app.module');
const { PrismaService } = require('../dist/prisma/prisma.service');
const { AllExceptionsFilter, safeDiagnostic, hashPassword, hashToken } = require('../dist/common/security');

async function run(pg) {
  const adapter = new PrismaPg(pg.pool);
  const connect = adapter.connect.bind(adapter);
  PrismaPg.prototype.connect = connect;
  const app = await NestFactory.create(AppModule, { logger:false, abortOnError:false });
  app.setGlobalPrefix('api');
  app.use(require('cookie-parser')());
  app.useGlobalPipes(new ValidationPipe({ whitelist:true, transform:true }));
  const filter = new AllExceptionsFilter();
  const handle = filter.catch.bind(filter);
  filter.catch = (err,host) => {
    if (!err.getStatus) {
      console.log('Excepción',host.switchToHttp().getRequest().path,err.code, err.meta?.driverAdapterError?.cause?.originalCode);
      console.log(safeDiagnostic(err));
    }
    handle(err,host);
  };
  app.useGlobalFilters(filter);
  const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');
  SwaggerModule.setup('api/docs',app,SwaggerModule.createDocument(app,
    new DocumentBuilder().addBearerAuth().addCookieAuth('vt_access').build()));
  await app.init();
  console.log('Nest inicializado');
  const db = app.get(PrismaService);
  let cookies = {}, clientNumber = 1;
  function request(path, body, csrf=true, method) {
    return new Promise((resolve,reject) => {
      const socket = new Duplex({ read(){}, write(chunk,enc,done){ done(); } });
      socket.remoteAddress = '127.0.0.'+clientNumber;
      const req = new IncomingMessage(socket);
      req.method = method || (body ? 'POST' : 'GET');
      req.url = '/api/' + path;
      const data = body ? JSON.stringify(body) : '';
      req.headers = { host:'localhost', 'user-agent':'VT-test', 'content-type':'application/json',
        'content-length':String(Buffer.byteLength(data)),
        cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; ') };
      if (csrf && cookies.vt_csrf) req.headers['x-csrf-token'] = cookies.vt_csrf;
      const res = new ServerResponse(req);
      res.assignSocket(socket);
      const end = res.end.bind(res);
      let result;
      res.end = function(chunk,...args) { result = chunk; queueMicrotask(complete); return end(chunk,...args); };
      const complete = () => {
        try {
          for (const cookie of res.getHeader('set-cookie') || []) {
            const [key,value] = cookie.split(';')[0].split('=');
            if (value) cookies[key]=value; else delete cookies[key];
          }
          console.log(req.method, path, res.statusCode);
          resolve({ status:res.statusCode, data:JSON.parse(result.toString()) });
        } catch { reject(Error('Respuesta inesperada')); }
      };
      req.complete = true;
      app.getHttpAdapter().getInstance()(req,res);
      if (body) req.push(Buffer.from(data));
      req.push(null);
    });
  }
  if (process.argv[2] === '--initial-qa') {
    await require('./initial-qa')(pg,db,request,challenge,()=>{cookies={};clientNumber++;});
    await app.close();
    return;
  }
  const password = crypto.randomBytes(18).toString('hex')+'Qx9!';
  const identifier = 'local@example.org';
  const id = crypto.randomUUID();
  const refresh = crypto.randomBytes(48).toString('hex');
  await db.$executeRaw`INSERT INTO "User" (id,email,"fullName","passwordHash","updatedAt")
    VALUES (${id},${identifier},'QA Local',${await hashPassword(password)},now())`;
  await db.refreshSession.create({data:{userId:id, familyId:crypto.randomUUID(),tokenHash:hashToken(refresh),expiresAt:new Date(Date.now()+600000)}});
  async function challenge() {
    const random = crypto.randomInt;
    let answer;
    crypto.randomInt = (a,b) => {
      const value = random(a,b);
      if (a === 100000) answer = String(value);
      return value;
    };
    let challenge;
    try { challenge = await request('auth/captcha'); } finally { crypto.randomInt = random; }
    assert(challenge.data.image.startsWith('data:image/svg+xml'));
    return { captchaId:challenge.data.id, answer };
  }
  async function login(pw=password) {
    return request('auth/login',{identifier, password:pw, ...await challenge()});
  }
  const clientPath = pg.work + '/client.cjs';
  require('node:child_process').execFileSync('../frontend/node_modules/.bin/esbuild', [
    'scripts/qa-client.ts','--bundle','--platform=node','--define:import.meta.env.VITE_API_URL="/api"',
    '--outfile=' + clientPath], {stdio:'ignore'});
  const { api, authService, evaluatePassword } = require(clientPath);
  assert.equal(evaluatePassword('abc').score,1);
  assert.equal(evaluatePassword('abcdefghij1').score,3);
  assert.equal(evaluatePassword(password).valid,true);
  global.document = { get cookie() { return cookies.vt_csrf ? 'vt_csrf='+cookies.vt_csrf : ''; } };
  api.defaults.adapter = async config => {
    assert(config.withCredentials);
    assert.equal(config.baseURL,'/api');
    const path = config.url.slice(1);
    if (config.method === 'post' && cookies.vt_csrf)
      assert(config.headers.get('X-CSRF-Token') === cookies.vt_csrf);
    const result = await request(path, config.data && JSON.parse(config.data));
    assert.equal(result.status,path === 'auth/register' ? 201 : 200);
    return {...result, config, headers:{}};
  };

  const docs = (await request('docs-json')).data;
  assert(docs.paths['/api/auth/refresh'].post.responses['401']);
  assert(docs.paths['/api/auth/login'].post.responses['400']);
  assert.deepEqual([...docs.components.schemas.LoginDto.required].sort(), ['answer','captchaId','identifier','password']);
  assert(docs.paths['/api/assistant/query'].post.responses['403']);
  assert(docs.paths['/api/auth/forgot-password'].post.responses['503']);
  delete process.env.SMTP_HOST;
  for (const email of [identifier,'unknown@example.org'])
    assert.equal((await request('auth/forgot-password',{email})).status,503);
  // Esquema anterior. Reproducir la consulta afectada sin cambiar el esquema.
  await assert.rejects(db.user.findFirst({ select:{resetHash:true} }), e => e.code === 'P2022');
  assert.equal((await request('health/ready')).status,503);
  assert.equal((await request('auth/refresh',{refreshToken:refresh})).status,200);
  assert.equal((await login()).status,200);
  assert.equal((await request('auth/me')).data.user.id,id);
  const old = cookies.vt_refresh;
  assert.equal((await request('auth/refresh',{},false)).status,403);
  assert.equal((await request('auth/refresh',{})).status,200);
  assert(old !== cookies.vt_refresh);
  assert.equal((await request('auth/me')).status,200);
  assert.equal((await request('customers')).status,403);
  await authService.logout();
  assert.equal((await request('auth/me')).status,401);
  assert.equal((await request('auth/refresh',{refreshToken:{}})).status,401);

  // Tres fallos y rechazo de la contraseña correcta durante el bloqueo.
  for (let i=1;i<=3;i++) {
    assert.equal((await login('wrong')).status,401);
    const account = await db.user.findUnique({where:{id}});
    assert.equal(account.failedLoginAttempts,i);
    assert.equal(!!account.lockedUntil,i===3);
  }
  assert.equal((await login()).status,401);
  await db.user.update({where:{id},data:{lockedUntil:new Date(0)}});
  assert.equal((await login()).status,200);
  await authService.logout();

  // Migración incremental sin pérdida de sesiones ni usuarios.
  const before = await db.refreshSession.count();
  await pg.migrate();
  assert.equal(await db.refreshSession.count(),before);
  assert.equal((await request('health/ready')).status,200);
  const role = await db.role.findUnique({where:{code:'VENDEDOR'}});
  await db.userRole.create({data:{userId:id,roleId:role.id}});
  const signIn = async pw => {
    const {captchaId,answer} = await challenge();
    return authService.login(identifier,pw,captchaId,answer);
  };
  const profile = await signIn(password);
  assert(profile.roles.includes('VENDEDOR'));
  assert(!('passwordHash' in profile || 'resetHash' in profile));
  assert.equal((await request('settings')).status,403);
  const terms=await request('quotations/conditions');
  assert.equal(terms.status,200);
  assert.deepEqual(Object.keys(terms.data),['quotationConditions']);
  const prior = cookies.vt_refresh;
  assert.equal((await authService.refresh()).id,id);
  assert(prior !== cookies.vt_refresh);
  assert.equal((await authService.me()).id,id);
  assert.equal((await request('dashboard/stats')).data.monthly.length,6);
  assert((await request('reports')).data.some(r => r.id==='ventas'));
  assert.equal((await request('reports/ventas')).status,200);
  assert.equal((await request('reports/ventas?from=2026-12-16&to=2026-12-15')).status,400);
  assert.equal((await request('reports/rentabilidad')).status,403);
  const client = await request('customers',{name:'Cliente QA',phone:'76543210'});
  assert.equal(client.status,201);
  const path = 'customers/'+client.data.id;
  assert.equal((await request(path,{name:'Cambio QA'},true,'PATCH')).status,200);
  assert.equal((await request(path,undefined,true,'DELETE')).status,200);
  assert.equal((await request(path)).data.active,false);
  assert(!(await request('customers')).data.some(row=>row.id===client.data.id));
  for (const filter of ['all','false']) assert((await request('customers?active='+filter)).data.some(row=>row.id===client.data.id));
  assert.equal((await request('customers?active=otro')).status,400);
  assert.equal((await request(path+'/restore',{})).data.active,true);
  assert.equal((await request(path)).data.name,'Cambio QA');
  await require('./trade-postgres')(request,db,id,client.data.id);
  cookies.vt_refresh = prior;
  assert.equal((await request('auth/refresh',{})).status,401);
  assert((await db.refreshSession.findUnique({where:{tokenHash:hashToken(prior)}})).revokedAt);

  await signIn(password);
  // Sustituir únicamente la entrega a SMTP y capturar el enlace efímero sin imprimirlo.
  const transport = require('node:child_process');
  const original = transport.spawn;
  Object.assign(process.env, {APP_URL:'https://example.org', SMTP_PORT:'465', SMTP_USER:'test', SMTP_PASSWORD:crypto.randomUUID(), SMTP_FROM:'test@example.org'});
  process.env.SMTP_HOST = 'smtp.invalid';
  let delivered;
  const message = new Promise(resolve => { delivered = resolve; });
  transport.spawn = () => {
    const { EventEmitter } = require('node:events');
    const runner = new EventEmitter();
    runner.stdin = new EventEmitter();
    runner.stdin.end = data => { delivered(JSON.parse(data)); runner.emit('close',0); };
    return runner;
  };
  assert.equal((await request('auth/forgot-password',{email:identifier})).status,202);
  const timer = setTimeout(() => { console.error('Falló la generación del enlace'); process.exit(1); },5000);
  const mail = await message;
  clearTimeout(timer);
  transport.spawn = original;
  const token = new URL(mail.link).hash.slice(1);
  const stored = await db.user.findUnique({where:{id}, select:{resetHash:true,resetExpires:true}});
  assert(stored.resetHash === hashToken(token) && stored.resetExpires > new Date());
  const next = password + 'B';
  assert(stored.resetExpires.getTime() <= Date.now()+900000);
  await db.user.update({where:{id},data:{resetExpires:new Date(Date.now()-1000)}});
  assert.equal((await request('auth/reset-password',{token,password:next})).status,400);
  await db.user.update({where:{id},data:{resetExpires:stored.resetExpires}});

  assert.equal((await request('auth/reset-password',{token,password:next})).status,200);
  assert.equal((await request('auth/reset-password',{token,password:next})).status,400);
  assert.equal((await request('auth/me')).status,401);
  assert.equal(await db.refreshSession.count({where:{userId:id,revokedAt:null}}),0);
  assert.equal((await signIn(next)).id,id);
  await authService.logout();
  const registration = {email:'cliente@example.org',password,fullName:'Cliente Temporal',phone:'76543210'};
  assert.equal((await request('auth/register',{...registration,password:'simple'})).status,400);
  const registered = await authService.registerClient(registration);
  assert.deepEqual(registered.roles,['CLIENTE']);
  assert.equal((await request('assistant/query',{question:'Ventas hoy'})).status,403);
  assert(!('passwordHash' in registered));
  const account = await db.user.findUnique({where:{id:registered.id}});
  assert(account.passwordHash.startsWith('$argon2id$'));
  assert.equal((await request('auth/change-password',{currentPassword:password,newPassword:next})).status,200);
  assert.equal((await request('auth/me')).status,401);
  const invalid = await challenge();
  assert.equal((await request('auth/login',{identifier,password:next,...invalid,answer:'000000'})).status,400);
  // Ventana independiente del tiempo que tarde la prueba comercial.
  clientNumber++;
  for (let i=0;i<10;i++) assert.equal((await request('auth/login',{})).status,400);
  assert.equal((await request('auth/login',{})).status,429);
  const events = await db.auditLog.findMany({where:{userId:id}});
  for (const event of ['LOGIN_SUCCESS','LOGOUT','LOGIN_LOCKED','LOGIN_BLOCKED','LOGIN_FAILED',
    'RESET_REQUEST','RESET_MAIL_ACCEPTED','PASSWORD_RECOVERED','REFRESH_TOKEN_REUSE_DETECTED','CUSTOMER_CREATE','CUSTOMER_DEACTIVATE']) {
    assert(events.some(row => row.action===event && row.userAgent==='VT-test' && row.ipAddress && row.createdAt),event);
  }
  for (const secret of [password,refresh,token,prior,identifier]) assert(!JSON.stringify(events).includes(secret));
  console.log('OK autenticación, rotación, bloqueo, recuperación, permisos, CRUD y auditoría');
  await require('./roles-postgres')(db,request,challenge,()=>{cookies={};clientNumber++;});
  await app.close();
}
(async () => {
  const pg = await standalone();
  try { await run(pg); } finally { pg.close(); }
})().catch(e => {
  console.error(e.name,e.code,e.meta?.driverAdapterError?.cause?.originalCode);
  console.error(safeDiagnostic(e), e.stack.match(/(?:auth|trade|roles)-postgres\.js:\d+:\d+/)?.[0]);
  process.exit(1);
});
