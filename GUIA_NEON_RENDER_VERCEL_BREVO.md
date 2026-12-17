# Integración de servicios existentes
 
Alcance confirmado por el titular: demostración académica sin actividad comercial. Usar datos de QA y una rama aislada del proyecto Neon existente, previa autorización. No copiar clientes, sesiones ni el administrador comercial al entorno de demostración.

No comparta claves, capturas con valores, enlaces de recuperación ni cadenas de conexión. Los cambios externos requieren autorización previa.

## SMTP local verificado

SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción. No repetir el envío ni reemplazar las claves.

## INTERVENCIÓN DEL USUARIO REQUERIDA

- Plataforma: Brevo para Render, tras autorización.
- Página o enlace: [Guía oficial de claves](https://help.brevo.com/hc/es/articles/40159485019794-Crear-y-administrar-claves-API).
- Menú: Configuración → SMTP y API → Claves API y MCP.
- Botón: Generar clave API, solo si falta una válida.
- Campo: nombre y permisos.
- Valor o procedencia del valor: ViracochaTyres Render, acceso al envío transaccional. Guardar en el gestor privado y en BREVO_API_KEY del backend. Una clave SMTP no sustituye una clave API.
- Motivo: [Render Free](https://render.com/docs/free) bloquea SMTP en 25, 465 y 587 y suspende servicios tras 15 minutos de inactividad. Se usa [POST /v3/smtp/email](https://developers.brevo.com/reference/send-transac-email) con HTTPS. El diagnóstico GET /v3/account puede requerir autorización adicional de lectura de cuenta.
- Qué debo confirmar después: remitente verificado y clave configurada sin revelar el valor. Un 201 indica aceptación. Revisar [logs transaccionales](https://help.brevo.com/hc/es/articles/208858829-Consultar-informes-de-los-emails-transaccionales) para la entrega.

## INTERVENCIÓN DEL USUARIO REQUERIDA

- Plataforma: Neon.
- Página o enlace: [Consola](https://console.neon.tech/).
- Menú: proyecto ya creado → Dashboard.
- Botón: Connect.
- Campo: Branch, Database, Role y Connection pooling.
- Valor o procedencia del valor: misma rama, base y rol en las dos conexiones de claves. Activado para DATABASE_URL del servidor y desactivado para DIRECT_URL del entorno privado de migraciones. Mantenga TLS y verificación del servidor. No sustituya backend/.env local.
- Motivo: evitar mezclar ramas o restaurar sobre datos existentes.
- Qué debo confirmar después: si el destino está vacío, versión y coincidencia de rama y base. No pulse Restore ni aplique SQL antes del respaldo y autorización.

## INTERVENCIÓN DEL USUARIO REQUERIDA

- Plataforma: Render, solo después de GitHub y Neon autorizados.
- Página o enlace: [Dashboard](https://dashboard.render.com/).
- Menú: New → Web Service → GitHub.
- Botón: Connect junto al repositorio privado aprobado. Create Web Service únicamente tras aprobar variables y destino.
- Campo: Branch, Root Directory, Runtime, Dockerfile Path, Instance Type, Environment y Health Check Path.
- Valor o procedencia del valor: rama comprobada, raíz vacía, Docker, ./Dockerfile, Free, /api/health/ready. Deje los comandos Docker predeterminados. En Environment → Add Environment Variable añada DATABASE_URL agrupada, JWT_ACCESS_SECRET generado en el panel, APP_URL y CORS_ORIGINS con el origen web HTTPS exacto, COOKIE_SECURE=true, TRUST_PROXY=1, MAIL_TRANSPORT=brevo, BREVO_API_KEY privada, SMTP_FROM=viracochatyres@gmail.com y SERVE_WEB=false. Render proporciona PORT. Sin dominio web confirmado, mantenga el servicio sin uso público de autenticación o recuperación.
- Motivo: iniciar Nest sin instalar otra base ni migrar en cada reinicio.
- Qué debo confirmar después: URL pública, respuesta de salud y disponibilidad de la base. Revise Events y Logs. No envíe datos sensibles.

## INTERVENCIÓN DEL USUARIO REQUERIDA

- Plataforma: Vercel con plan compatible.
- Página o enlace: [Panel](https://vercel.com/dashboard).
- Menú: Add New → Project → Import Git Repository.
- Botón: Import sobre el repositorio privado. Deploy después de aprobar el proxy.
- Campo: Root Directory, Framework Preset, Build Command, Output Directory y Environment Variables.
- Valor o procedencia del valor: frontend, Vite, npm run build, dist y VITE_API_URL=/api. Antes ejecute en frontend `npm run configure:vercel` con RENDER_API_ORIGIN igual al origen HTTPS público de Render sin ruta ni barra final. El script rehúsa sobrescribir el archivo. Revise y publique con autorización. La primera regla reenvía /api y la segunda resuelve las rutas SPA.
- Motivo: mantener las cookies SameSite=Lax en un mismo origen visible al navegador. El frontend no recibe ningún secreto.
- Qué debo confirmar después: dominio estable y resultado en Deployments → Build Logs. En Render → servicio → Environment → Edit actualice APP_URL y CORS_ORIGINS con ese origen sin ruta, luego Save Changes con autorización. Pruebe un enlace /recuperar con fragmento, login, renovación y cierre desde ambos tamaños de pantalla.
