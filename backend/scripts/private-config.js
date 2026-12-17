// Solo para ejecución local explícita. No carga secretos en React ni sustituye DATABASE_URL.
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
function loadBrevo() {
  const lines = readFileSync(resolve(__dirname,'../../claves'),'utf8').split(/\r?\n/).map(l=>l.trim());
  const host = lines.find(l=>l==='smtp-relay.brevo.com');
  const port = lines.find(l=>/^(465|587|2525)$/.test(l));
  const user = lines.find(l=>/^[^\s@]+@smtp-brevo\.com$/.test(l));
  const key = lines.join('\n').match(/\bxsmtpsib-[^\s]+/)?.[0];
  if (!host || !port || !user || !key) throw new Error('Configuración Brevo incompleta');
  require('dotenv').config({path:['.env','../.env']});
  process.env.APP_URL ||= 'http://localhost:5173';
  Object.assign(process.env,{SMTP_FROM:'viracochatyres@gmail.com',SMTP_HOST:host,SMTP_PORT:port,SMTP_USER:user,SMTP_PASSWORD:key});
}
try { loadBrevo(); } catch {
  console.error('No se pudo cargar Brevo desde el archivo local privado');
  process.exit(1);
}
