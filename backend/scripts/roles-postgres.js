// Solo para el clúster monousuario creado por auth-postgres.js.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {hashPassword,ROLE_DEFINITIONS} = require('../dist/common/security');
module.exports = async function testRoles(db, request, challenge, nextClient) {
  const checks = {
    SUPERADMIN:['users','audit'], ADMIN:['users','audit'], GERENTE:['cash','audit'],
    CONTADOR:['cash','audit'], CAJERO:['cash','users'], INVENTARIO:['products','cash'],
    AUDITOR:['audit','cash'], VENDEDOR:['customers','cash'], CLIENTE:['auth/me','cash'],
  };
  for (const role of ROLE_DEFINITIONS) {
    const code=role.code;
    const [allow,deny]=checks[code];
    nextClient();
    const email='qa-role-'+code.toLowerCase()+'@example.org';
    const password=crypto.randomBytes(20).toString('hex')+'Aa8!';
    const row=await db.role.findUniqueOrThrow({where:{code}});
    const user=await db.user.create({data:{email,fullName:'QA '+code,passwordHash:await hashPassword(password),
      mustChangePassword:true,roles:{create:{roleId:row.id}}}});
    assert(user.passwordHash.startsWith('$argon2id$'));
    const login = async pw=>request('auth/login',{identifier:email,password:pw,...await challenge()});
    assert.equal((await login(password)).status,200);
    assert.equal((await request('dashboard/stats')).status,403);
    const newPassword=crypto.randomBytes(20).toString('hex')+'Bb4!';
    assert.equal((await request('auth/change-password',{currentPassword:password,newPassword})).status,200);
    const profile=await login(newPassword);
    assert.equal(profile.status,200);
    assert.equal(profile.data.user.mustChangePassword,false);
    assert.deepEqual(profile.data.user.roles,[code]);
    assert.deepEqual([...profile.data.user.permissions].sort(),[...role.permissions].sort());
    assert.equal((await request(allow)).status,200);
    assert.equal((await request(deny)).status,['ADMIN','SUPERADMIN'].includes(code)?200:403);
    if (!role.permissions.includes('finance.write')) {
      assert.equal((await request('cash/close',{})).status,403);
    }
    if (!role.permissions.includes('finance.read')) {
      assert.equal((await request('assistant/query',{question:'Ingresos de caja'})).status,403);
    }
    assert.equal((await request('auth/logout',{})).status,200);
    console.log('OK perfil',code);
  }
};
