import { config } from 'dotenv';
import { mailConfiguration, sendMail } from '../src/modules/auth/mail';
config({path:['.env','../.env']});
(async () => {
  mailConfiguration();
  if (process.argv.includes('--send-test')) {
    await sendMail({probe:true});
    console.log('Mensaje aceptado por el proveedor. Entrega y recepción pendientes.');
    return;
  }
  await sendMail();
  console.log(process.env.MAIL_TRANSPORT === 'brevo' ? 'Acceso HTTPS a Brevo confirmado sin envío.' : 'Conexión TLS y autenticación SMTP correctas. No se envió correo.');
})().catch(error => {
  console.error('Comprobación de correo fallida. ' + error.message);
  process.exitCode = 1;
});
