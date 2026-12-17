// Huella conjunta. Nunca imprimir filas, hashes de contraseña ni credenciales.
const {createHash} = require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
async function proof(client) {
  const hash=createHash('sha256');
  const schema=fs.readFileSync(path.join(__dirname,'../prisma/schema.prisma'),'utf8');
  for(const [,table] of schema.matchAll(/^model (\w+) \{/gm)) {
    const {rows}=await client.query('SELECT count(*)::text AS n FROM public."'+table+'"');
    hash.update(table+'='+rows[0].n+'\n');
  }
  const queries=[
    `SELECT id,email,"fullName","isActive","passwordHash" FROM public."User"
     WHERE email='admin@viracochatyres.com' ORDER BY id`,
    'SELECT id,code,name,description,"isSystem" FROM public."Role" ORDER BY id COLLATE "C"',
    'SELECT id,code,name,module,description FROM public."Permission" ORDER BY id COLLATE "C"',
    'SELECT "roleId","permissionId" FROM public."RolePermission" ORDER BY 1,2',
    'SELECT "userId","roleId" FROM public."UserRole" ORDER BY 1,2',
  ];
  for(const sql of queries) {
    const {rows}=await client.query(sql);
    hash.update(JSON.stringify(rows));
  }
  return hash.digest('hex');
}
module.exports=proof;
if(require.main===module) {
  (async()=>{
    const host=process.env.PGHOST;
    if(!/^\/tmp\/vt-restore\.[a-zA-Z0-9]+$/.test(host)) throw Error();
    const expected=JSON.parse(fs.readFileSync(path.join(process.argv[2],'manifest.json'))).proof;
    const client=new (require('pg').Client)({host,database:'postgres',port:5432,ssl:false});
    try {
      await client.connect();
      await client.query('BEGIN READ ONLY');
      if(!expected || expected!==await proof(client)) throw Error();
      console.log('Coinciden recuentos, identidad y credencial del administrador, roles, permisos y asignaciones.');
    } finally { await client.end(); }
  })().catch(()=>{ console.error('No se pudo verificar la equivalencia del respaldo.'); process.exitCode=1; });
}
