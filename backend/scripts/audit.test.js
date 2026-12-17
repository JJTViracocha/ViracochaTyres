const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { JwtService } = require('@nestjs/jwt');
const { validate } = require('class-validator');
const { AuthService, JWT_SECRET } = require('../dist/modules/auth/auth.service');
const { issueCaptcha, consumeCaptcha } = require('../dist/modules/auth/captcha');
const { PermissionsGuard, CsrfGuard } = require('../dist/modules/auth/auth.guards');
const { hashPassword, verifyPassword, hashToken, validatePasswordStrength } = require('../dist/common/security');
const { ContactsService, CustomerDto } = require('../dist/modules/contacts/contacts.module');
const { ProductDto } = require('../dist/modules/products/products.module');
const { dashboardStats } = require('../dist/modules/dashboard/dashboard.service');
const { buildReport, ReportsService } = require('../dist/modules/reports/reports.service');
const { today } = require('../dist/common/fmt');
const { parseDT } = require('../dist/common/util');

const req = { ip: '127.0.0.1', headers: { 'user-agent': 'test' }, method: 'POST' };
function challenge(t) {
  const random = crypto.randomInt;
  const spy = t.mock.method(crypto, 'randomInt', (a,b) => a === 100000 ? 123456 : random(a,b));
  try { return issueCaptcha().id; } finally { spy.mock.restore(); }
}

test('CAPTCHA válido, incorrecto, consumido y vencido', t => {
  const id = challenge(t);
  assert(consumeCaptcha(id, '123456'));
  assert(!consumeCaptcha(id, '123456'));
  const bad = challenge(t);
  assert(!consumeCaptcha(bad, '000000'));
  assert(!consumeCaptcha(bad, '123456'));
  const expired = challenge(t);
  const later = Date.now() + 121000;
  t.mock.method(Date, 'now', () => later);
  assert(!consumeCaptcha(expired, '123456'));
});

test('login, bloqueo, expiración, JWT, renovación, logout y recuperación con repositorio en memoria', async t => {
  const password = crypto.randomBytes(15).toString('hex') + 'Xz!8';
  const user = { id: 'test', email: 'qa@example.org', fullName: 'Persona', roles: [], isActive: true,
    passwordHash: await hashPassword(password), failedLoginAttempts: 0 };
  assert.match(user.passwordHash, /^\$argon2id\$/);
  assert.throws(() => validatePasswordStrength('simple'));
  const sessions = [], actions = [], cookies = {};
  const res = { cookie: (k,v) => cookies[k] = v, clearCookie: k => delete cookies[k] };
  const db = {
    run: fn => fn(db), $queryRaw: async () => [],
    user: {
      findFirst: ({where}) => where.OR[0].email === user.email ? user : null,
      findUniqueOrThrow: () => user,
      findUnique: ({where}) => where.id === user.id || (where.resetHash && where.resetHash === user.resetHash) ? user : null,
      update: ({data}) => Object.assign(user, data),
      updateMany: ({data,where}) => {
        if (where.resetHash && where.resetHash !== user.resetHash) return {count:0};
        Object.assign(user, data);
        return {count:1};
      },
    },
    refreshSession: {
      create: ({data}) => {
        const row = {id: String(sessions.length), user, ...data};
        sessions.push(row);
        return row;
      },
      findUnique: ({where}) => sessions.find(s => s.tokenHash === where.tokenHash),
      update: ({data,where}) => Object.assign(sessions[where.id], data),
      updateMany: ({data,where}) => {
        const rows = sessions.filter(s => !s.revokedAt && (!where.id || s.id === where.id));
        rows.forEach(s => Object.assign(s, data));
        return {count: rows.length};
      },
    },
  };
  const jwt = new JwtService();
  const auth = new AuthService(db, jwt, {log: e => actions.push(e.action)});
  const login = (pw, email=user.email) => auth.login(email, pw, challenge(t), '123456', req, res);
  await assert.rejects(login(password, 'unknown@example.org'), /Credenciales inválidas/);
  for (let n = 1; n <= 3; n++) {
    await assert.rejects(login('wrong'), /Credenciales inválidas/);
    assert.equal(user.failedLoginAttempts, n);
    assert.equal(!!user.lockedUntil, n === 3);
  }
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  // Simular la exclusión de FOR UPDATE. PostgreSQL monousuario no comprueba contención real.
  let queue = Promise.resolve();
  db.run = fn => {
    const result = queue.then(() => fn(db));
    queue = result.catch(() => undefined);
    return result;
  };
  const start = Date.now();
  await Promise.all(Array.from({length:4}, () => assert.rejects(login('wrong'), /Credenciales inválidas/)));
  assert.equal(user.failedLoginAttempts, 3);
  assert(user.lockedUntil.getTime() >= start + 900000 && user.lockedUntil.getTime() <= Date.now() + 900000);
  await assert.rejects(login(password), /Credenciales inválidas/);
  user.lockedUntil = new Date(0);
  await assert.rejects(login('wrong'), /Credenciales inválidas/);
  assert.equal(user.failedLoginAttempts, 1);
  const r = await login(password);
  assert.equal(user.failedLoginAttempts, 0);
  assert(!('passwordHash' in r.user));
  assert.equal(jwt.verify(r.accessToken, { secret: JWT_SECRET }).sub, user.id);
  const first = cookies.vt_refresh;
  await auth.refresh(first, req, res);
  assert(sessions[0].revokedAt);
  assert.notEqual(first, cookies.vt_refresh);
  await auth.logout(cookies.vt_refresh, undefined, req, res);
  assert(sessions[1].revokedAt);
  await login(password);
  const token = crypto.randomBytes(32).toString('hex');
  user.resetHash = hashToken(token);
  user.resetExpires = new Date(0);
  const next = password + 'Q';
  await assert.rejects(auth.resetPassword(token, next, req), /vencido/);
  user.resetExpires = new Date(Date.now() + 10000);
  await auth.resetPassword(token, next, req);
  assert(await verifyPassword(user.passwordHash, next));
  assert(sessions.every(s => s.revokedAt));
  await assert.rejects(auth.resetPassword(token, next, req), /vencido/);
  for (const event of ['LOGIN_LOCKED','LOGIN_BLOCKED','LOGIN_SUCCESS','LOGOUT','PASSWORD_RECOVERED']) assert(actions.includes(event));
  await login(next);
  sessions.at(-1).expiresAt = new Date(0);
  const exits = actions.filter(a => a === 'LOGOUT').length;
  await assert.rejects(auth.refresh(cookies.vt_refresh,req,res),/expirada/);
  assert(actions.includes('SESSION_EXPIRED'));
  assert.equal(actions.filter(a => a === 'LOGOUT').length, exits);
  await login(next);
  await auth.changePassword(user.id, next, next + '8', req, res);
  assert(sessions.every(s => s.revokedAt));
});

test('permisos y CSRF', async () => {
  const request = { ...req, user: {roles: ['CLIENTE'], permissions: []}, cookies: {vt_access: 'test'} };
  const ctx = {getClass: () => null, getHandler: () => null, switchToHttp: () => ({getRequest: () => request})};
  const guard = new PermissionsGuard({ getAllAndOverride: key => key === 'vt:permissions' ? ['sales.read'] : false }, {log: async () => {}});
  await assert.rejects(guard.canActivate(ctx), /permisos/);
  request.user.permissions.push('sales.read');
  assert(await guard.canActivate(ctx));
  assert.throws(() => new CsrfGuard().canActivate(ctx), /CSRF/);
});

test('validación y baja reversible de cliente con repositorio en memoria', async () => {
  const errors = await validate(Object.assign(new CustomerDto(), {name:' ', phone:'abcdef', email:'x'}));
  assert.equal(errors.length, 3);
  assert((await validate(Object.assign(new ProductDto(), {price:-1}))).some(e => e.property === 'price'));
  assert.throws(() => parseDT('2026-02-30'));
  const row = {id:'test'};
  const service = new ContactsService({customer: {
    create: ({data}) => Object.assign(row, data), findUnique: () => row, update: ({data}) => Object.assign(row, data),
  }});
  await service.createCustomer({name:'Prueba'});
  await service.updateCustomer(row.id, {name:'Cambio'});
  await service.setCustomerActive(row.id, false);
  assert.equal((await service.customer(row.id)).active, false);
  assert.equal((await service.setCustomerActive(row.id, true)).name, 'Cambio');
});

test('ventas netas, filtros, anulaciones y permisos de reportes', () => {
  const sale = {date:today(), total:100, returned:10, paid:50, items:[], number:'V1', status:'Pendiente', type:'Crédito'};
  const data = {sales:[sale, {...sale,status:'Anulada'}], customers:[], purchases:[], expenses:[], products:[],
    usedTires:[], movements:[], inquiries:[], payments:[], reservations:[]};
  assert.equal(dashboardStats(data).monthly.at(-1).Ventas, 90);
  assert.equal(buildReport('ventas', data, {}).totals[5], 90);
  assert.equal(buildReport('ventas', data, {from:'2999-01-01'}).rows.length, 0);
  assert.equal(new ReportsService().defs({roles:[], permissions:[]}).length, 0);
});

test('catálogo sin notas internas y menú coherente con rutas y permisos', () => {
  const {buildCatalog} = require('../dist/modules/public/catalog.service');
  const tire = {active:true, published:true, status:'Disponible', notes:'Nota privada', purchasePrice:300};
  const result = buildCatalog({products:[], usedTires:[tire, {...tire, active:false}]});
  assert.equal(result.length, 1);
  assert(!JSON.stringify(result).includes('Nota privada'));
  assert(!('purchasePrice' in result[0]));
  const fs = require('node:fs');
  const layout = fs.readFileSync('../frontend/src/layouts/AdminLayout.tsx','utf8');
  const routes = fs.readFileSync('../frontend/src/routes/AppRoutes.tsx','utf8');
  const entries = [...layout.matchAll(/to: '([\w/-]+)'.*?perms: \['([\w.]+)'\]/g)];
  assert(entries.length >= 18);
  for (const [,path,perm] of entries) {
    const route = path === '/admin' ? 'Route index' : 'Route path="' + path.slice(7) + '"';
    assert(routes.includes(route + " element={<RequirePermission permissions={['" + perm + "']}"), path);
  }
});

test('recuperación por correo entrega fragmento, persiste solo hash y no revela cuentas', async t => {
  const { EventEmitter } = require('node:events');
  const child = require('node:child_process');
  let mail, stored, exitCode = 0;
  const previous = Object.fromEntries(['APP_URL','SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASSWORD','SMTP_FROM'].map(k => [k,process.env[k]]));
  t.after(() => {
    for (const [key,value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  Object.assign(process.env, {APP_URL:'https://example.org', SMTP_PORT:'465', SMTP_USER:'test', SMTP_PASSWORD:crypto.randomUUID(), SMTP_FROM:'test@example.org'});
  process.env.SMTP_HOST = 'smtp.example.org';
  t.mock.method(child,'spawn', () => {
    const runner = new EventEmitter();
    runner.stdin = new EventEmitter();
    runner.stdin.end = input => { mail = JSON.parse(input); runner.emit('close',exitCode); };
    return runner;
  });
  const user = {id:'test',email:'qa@example.org',isActive:true};
  const auth = new AuthService({hasRecoveryColumns:async () => true,user:{
    findUnique: ({where}) => where.email === user.email ? user : null,
    updateMany: ({data}) => {stored = data; return {count:1};},
  }}, null, {log: async () => {}});
  const result = await auth.requestReset(user.email,req);
  assert.deepEqual(await auth.requestReset('other@example.org',req),result);
  await new Promise(resolve => setImmediate(resolve));
  const url = new URL(mail.link);
  assert.equal(url.pathname,'/recuperar');
  assert.equal(url.search,'');
  assert.equal(url.hash.length,65);
  assert.equal(stored.resetHash, hashToken(url.hash.slice(1)));
  assert(stored.resetExpires > new Date());
  exitCode = 23;
  assert.deepEqual(await auth.requestReset(user.email,req),result);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(stored,{resetHash:null,resetExpires:null});
  delete process.env.SMTP_HOST;
  for (const address of [user.email,'other@example.org'])
    await assert.rejects(auth.requestReset(address,req), e => e.getStatus() === 503);
});

test('precio mínimo y duplicados', async () => {
  const { ProductsService } = require('../dist/modules/products/products.module');
  const products = new ProductsService({product:{findUnique: () => ({code:'QA1'})}});
  await assert.rejects(products.create({cost:12,price:10}), /menor al costo/);
  await assert.rejects(products.create({code:'QA1',cost:10,price:12}), /código/);
});

test('el diagnóstico incluye códigos y marcos locales sin argumentos, SQL ni valores de entrada', () => {
  const {safeDiagnostic} = require('../dist/common/security');
  const detail = safeDiagnostic({
    code:'P2022', meta:{driverAdapterError:{cause:{originalCode:'42703'}}},
    stack:'Error: contenido privado\n    at async AuthService.login (/srv/dist/modules/auth/auth.service.js:28:9)',
  });
  assert.equal(detail,'P2022 | 42703 | AuthService.login (modules/auth/auth.service.js:28:9)');
});

test('Fotos nuevas limitadas y conservación de ilustraciones existentes', () => {
  const {validatePhotos} = require('../dist/common/photos');
  const legacy = 'data:image/svg+xml;utf8,legacy';
  validatePhotos([legacy], [legacy]);
  validatePhotos([]);
  for (const photos of [[legacy], ['https://example.org/a'], [null], ['data:image/jpeg;base64,YQ=='], Array(5).fill('/logo/viracocha-logo.jpg')])
    assert.throws(() => validatePhotos(photos));
});
