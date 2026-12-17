import { spawn } from 'node:child_process';
import { isEmail } from 'class-validator';

export function mailConfiguration() {
  const env = process.env;
  const transport = env.MAIL_TRANSPORT || 'smtp';
  if (!['smtp','brevo'].includes(transport)) throw new Error('MAIL_TRANSPORT inválido');
  const missing = ['APP_URL','SMTP_FROM', ...(transport === 'brevo' ? ['BREVO_API_KEY'] :
    ['SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASSWORD'])]
    .filter(key => !env[key]?.trim());
  if (missing.length) throw new Error('Faltan variables ' + missing.join(', '));
  if (!isEmail(env.SMTP_FROM!) || (transport === 'smtp' && (!/^\d{1,5}$/.test(env.SMTP_PORT!) ||
      Number(env.SMTP_PORT) < 1 || Number(env.SMTP_PORT) > 65535 || /[\s/:]/.test(env.SMTP_HOST!))))
    throw new Error('Revise SMTP_FROM, SMTP_HOST y SMTP_PORT');
  let origin: URL;
  try { origin = new URL(env.APP_URL!); } catch { throw new Error('APP_URL inválida'); }
  const local = ['localhost','127.0.0.1'].includes(origin.hostname) && origin.protocol === 'http:';
  if ((local && env.NODE_ENV === 'production' && env.COOKIE_SECURE !== 'false') || (!local && origin.protocol !== 'https:') || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) throw new Error('APP_URL debe ser el origen HTTPS o localhost');
  return new URL('/recuperar', origin);
}

const codes: Record<number, string> = {
  26: 'Brevo HTTPS rechazó la credencial o el acceso', 27: 'Brevo HTTPS rechazó la solicitud',
  28: 'Brevo HTTPS sin confirmación, revise registros antes de repetir',
  29: 'DNS no disponible', 30: 'conexión de red no permitida',
  20: 'configuración', 21: 'autenticación SMTP', 22: 'TLS o certificado',
  23: 'rechazo SMTP permanente', 24: 'red o rechazo temporal tras reintentos',
  25: 'conexión interrumpida durante la entrega',
};

export async function sendMail(data?: { email: string; link: string } | { probe: true }) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('python3', ['scripts/send-reset.py', ...(data ? [] : ['--check'])], {
      timeout: 45000, stdio: ['pipe', 'ignore', 'ignore'],
      env: Object.fromEntries(Object.entries(process.env).filter(([key]) =>
        key.startsWith('SMTP_') || ['MAIL_TRANSPORT','BREVO_API_KEY','PATH', 'LANG', 'SSL_CERT_FILE', 'SSL_CERT_DIR'].includes(key))),
    });
    child.on('error', () => reject(new Error('Python 3 no disponible')));
    child.on('close', code => code === 0 ? resolve() : reject(new Error(codes[code ?? -1] || 'proceso de correo o tiempo agotado')));
    child.stdin.on('error', () => reject(new Error('entrada del proceso de correo')));
    child.stdin.end(data ? JSON.stringify(data) : '');
  });
}
