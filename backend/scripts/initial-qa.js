// Exclusivo de auth-postgres --initial-qa. Nunca apunta a la instalación comercial.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { ROLE_DEFINITIONS, hashPassword, validatePasswordStrength } = require('../dist/common/security');

module.exports = async function provision(pg,db,request,challenge,nextClient) {
  const output = '../CREDENCIALES_INICIALES.txt';
  assert(!fs.existsSync(output),'Ya existe un archivo de acceso');
  await pg.migrate();
  assert.equal(await db.user.count(),0);
  const lines = ['SOLO QA LOCAL AISLADA. No usar en producción.',
    'Clúster privado temporal de PostgreSQL. No corresponde a la base comercial.',
    'Directorio de QA: '+pg.work,'Cambio obligatorio de contraseña al primer ingreso.'];
  for (const {code,name} of ROLE_DEFINITIONS.filter(r=>r.code!=='CLIENTE')) {
    nextClient();
    const username='qa_'+code.toLowerCase();
    const fullName='Pruebas '+name;
    const email=username+'@example.invalid';
    const password=crypto.randomBytes(24).toString('base64url')+'a7!Z';
    validatePasswordStrength(password,{email,username,fullName});
    const role = await db.role.findUniqueOrThrow({where:{code}});
    const account=await db.user.create({data:{fullName,username,email,passwordHash:await hashPassword(password),
      mustChangePassword:true,roles:{create:{roleId:role.id}}}});
    assert(account.passwordHash.startsWith('$argon2id$'));
    const result=await request('auth/login',{identifier:username,password,...await challenge()});
    assert.equal(result.status,200);
    assert.equal(result.data.user.id,account.id);
    assert(result.data.user.mustChangePassword);
    assert.deepEqual(result.data.user.roles,[code]);
    assert.equal((await request('dashboard/stats')).status,403);
    assert.equal((await request('auth/logout',{})).status,200);
    lines.push('', 'Nombre completo: '+fullName,'Usuario: '+username,'Correo: '+email,
      'Rol: '+code,'Contraseña temporal: '+password,'Cambio obligatorio: sí');
  }
  for (const table of ['product','usedTire','stockLevel','inventoryMovement','customer','supplier','sale','purchase','reservation','quotation','cashMovement','expense'])
    assert.equal(await db[table].count(),0);
  assert.equal(await db.refreshSession.count({where:{revokedAt:null}}),0);
  fs.writeFileSync(output,lines.join('\n')+'\n',{flag:'wx',mode:0o600});
  console.log('QA aislada verificada. Sin inventario, operaciones ni sesiones activas.');
};
