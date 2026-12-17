// Arranque exclusivo del clúster temporal emitido por initial-qa.js.
const { readFileSync, lstatSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { userInfo } = require('node:os');
const { randomBytes } = require('node:crypto');
const local = '../CREDENCIALES_INICIALES.txt';
const check = (file, mask) => {
  const st=lstatSync(file);
  if (st.isSymbolicLink() || st.uid!==process.getuid() || (st.mode & 0o777)!==mask)
    throw new Error('Revise propiedad y permisos de QA');
};
check(local,0o600);
const path=readFileSync(local,'utf8').match(/^Directorio de QA: (\/tmp\/vt-login-[a-zA-Z0-9]{6})$/m)?.[1];
if (!path) throw new Error('Falta referencia local de QA');
check(path,0o700);
check(path+'/data',0o700);
const run=(...args)=>spawnSync('pg_ctl',['-D',path+'/data',...args],{stdio:'inherit'}).status;
if(process.argv[2]==='stop') process.exit(run('stop','-m','fast')??1);
const status=run('status');
if(status!==0 && (status!==3 || run('start','-l',path+'/qa.log','-w')!==0))
  throw new Error('No se pudo arrancar PostgreSQL local de QA');
const url=new URL('postgresql://localhost/postgres');
url.username=userInfo().username;
url.searchParams.set('host',path);
if(require('pg-connection-string').parse(url.href).host!==path) throw new Error('Socket de QA no válido');
Object.assign(process.env,{DATABASE_URL:url.href,DIRECT_URL:'',MAIL_TRANSPORT:'smtp',BREVO_API_KEY:'',HOST:'127.0.0.1',SMTP_HOST:'',SMTP_PASSWORD:'',
  NODE_ENV:'development',PORT:'3000',JWT_ACCESS_SECRET:randomBytes(48).toString('hex')});
require('../dist/main');
