# Instalación y ejecución

## Entorno de QA local independiente

En backend, con PostgreSQL de la misma versión mayor que generó el clúster, Node y ambas instalaciones de npm disponibles, ejecute los comandos siguientes. Requieren el mismo usuario de sistema propietario del clúster.

```bash
cd backend
npm run build
npm run qa:start
```

En otra terminal ejecute `cd frontend && npm run dev` desde la raíz. Finalice Nest con Ctrl+C y después ejecute `npm run qa:stop` en backend. La QA usa un directorio temporal privado, socket Unix con autenticación peer y sin TCP en PostgreSQL. No usa SMTP. En la sesión de auditoría PostgreSQL no obtuvo permiso para crear el socket. Las credenciales se verificaron en modo monousuario mediante Nest.

Si el directorio temporal desapareció, resguarde el archivo anterior en un directorio privado fuera de Git antes de ejecutar `npm run qa:create` desde backend. Este comando crea un nuevo clúster independiente y rehúsa sobrescribir el listado existente. Nunca ejecute db:setup sobre esta QA creada directamente con migraciones SQL de ensayo.

## Brevo local para la instalación habitual

Desde backend ejecute `npm run smtp:brevo` para verificar TLS y autenticación sin envío. Después de confirmar el destino de PostgreSQL y verificar el respaldo, use `npm run build` y `npm run start:brevo`. El proceso lee el archivo privado local, mantiene DATABASE_URL y usa el remitente oficial confirmado y APP_URL con valor local por defecto. SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción. El inicio normal con start:dev requiere las variables SMTP del servidor y no lee el archivo privado. En producción solo se usan variables de entorno privadas.

VIRACOCHATYRES — GUÍA DE INSTALACIÓN Y EJECUCIÓN
17 de diciembre de 2026

## 1. Si ya tiene la instalación
Conserve los .env, el directorio de datos y el administrador. Compruebe que
PostgreSQL está activo y que backend/.env apunta a la base prevista. No inicie
otra instancia sobre el mismo volumen. Para el desarrollo, desde la raíz use
dos terminales independientes con las dependencias instaladas.

Terminal 1
  cd backend
  npm run start:dev
Terminal 2
  cd frontend
  npm run dev

Direcciones locales previstas, sin verificación HTTP externa en esta sesión
  http://localhost:5173
  http://localhost:3000/api/health/ready
  http://localhost:3000/api/docs

El inicio sincroniza definiciones de roles y permisos. Para ensayar cambios
use una base de QA independiente. Si readiness responde 503 consulte la sección
38 de la auditoría. No ejecute migraciones a ciegas. La migración
20261215010000_recovery agrega dos columnas opcionales a User y un índice único.
Puede bloquear escrituras mientras se crea el índice. Antes de intervenir una
base existente identifique el historial, haga un respaldo pg_dump en formato
personalizado fuera del repositorio, compruebe pg_restore --list y ensaye su
restauración en una base aislada vacía. Compare recuentos y esquema y obtenga
autorización. No se modificó la instalación comercial durante la auditoría.

## 2. Instalación nueva y aislada
Necesita Node 22.12+ compatible con Prisma 7, npm, Python 3.10+ y PostgreSQL.
Cree los archivos .env y backend/.env solo si faltan, a partir de sus ejemplos.
En una base vacía use credenciales nuevas, JWT_ACCESS_SECRET aleatorio de al
menos 32 caracteres y DATABASE_URL con usuario, contraseña codificada, host,
puerto y nombre de esa base. El servicio PostgreSQL de Compose publica por
defecto 5434 en localhost. Para usarlo confirme primero el proyecto y volumen
de destino y ejecute docker compose up -d postgres desde la raíz.

Solo para esa instalación nueva, desde la raíz
  cd backend
  npm ci
  npm run db:setup
  cd ../frontend
  npm ci
El postinstall genera Prisma. db:setup aplica las migraciones pendientes.
No ejecute seeds. La creación inicial del administrador corresponde al titular
en una instalación sin administrador. No la repita en la instalación existente.
Arranque como en el punto 1. Para probar las imágenes consulte la sección 32
de la auditoría. Ejecute la preparación independiente de GUIA_DOCKER_KUBERNETES.md.

## 3. Activar la recuperación por correo
Configure en backend/.env o en el entorno privado del servidor los seis valores
siguientes. No comparta claves por chat, Git, React ni capturas de pantalla.
  APP_URL        http://localhost:5173 en Vite, http://localhost:8080 en Compose
                 o el origen HTTPS público de la web sin rutas.
  SMTP_HOST      nombre del servidor SMTP del proveedor, sin protocolo.
  SMTP_PORT      465 con TLS implícito o 587/2525 con STARTTLS si lo admite.
  SMTP_USER      usuario SMTP, que puede diferir del remitente.
  SMTP_PASSWORD  clave de transporte SMTP emitida por el proveedor.
  SMTP_FROM      dirección de correo verificada, sin nombre ni corchetes.
Para Compose las cinco variables SMTP van en .env de la raíz. En Render use
variables privadas del servicio. Instale certificados CA válidos. Desde backend
  npm run smtp:check
El comando verifica formato, TLS y autenticación sin enviar correo. Reinicie la
API. Pruebe con una cuenta de QA activa cuyo buzón controle y tenga autorizado.
202 confirma la solicitud. 503 indica indisponibilidad de configuración o base.
Consulte RESET_REQUEST y RESET_MAIL_ACCEPTED o RESET_MAIL_FAILED en auditoría.
La aceptación por el servidor de salida no demuestra recepción. Revise rebotes,
spam, remitente y autenticación del dominio en el proveedor. Solo el enlace más
reciente es válido durante 15 minutos. Abra el enlace, cambie la contraseña de
QA, verifique que el enlace no se reutilice y que las sesiones previas caduquen.
Nunca registre el enlace, el fragmento ni el contenido del mensaje.

## 4. Verificación local sin datos comerciales
En frontend ejecute npm run lint y npm run build. En backend ejecute en orden
  npm run lint
  npm run build
  npx --no-install prisma validate
  npm test
  npm run test:auth:pg
Desde la raíz ejecute bash scripts/check-report.sh. Las pruebas temporales
requieren initdb y postgres en PATH, usuario sin privilegios de root, ambos
proyectos instalados y para el PDF pdfinfo y pdftotext. No use test:e2e sobre
la instalación comercial. El asistente está en /admin/asistente con permiso
dashboard.view y permisos específicos por tema. No necesita API key.

## 5. Preparación de publicación separada
Verifique en el clon auténtico rama, remoto, historial y archivos rastreados.
Revise git status --short y git diff --cached --stat, compruebe la exclusión de
secretos y respaldos, y confirme la autorización antes de publicar. Mantenga
repositorio privado. Ningún recurso externo se creó aquí.

Neon. Prepare una base nueva sin datos comerciales. Use la URL de conexión
agrupada de Neon con host -pooler en DATABASE_URL y la directa en DIRECT_URL
para migraciones. Ambas deben corresponder al mismo proyecto, rama y base.
Mantenga TLS con validación del certificado, preferentemente sslmode=verify-full.
Render y Vercel. Consulte GUIA_NEON_RENDER_VERCEL_BREVO.md. La imagen predeterminada ejecuta solo Nest. Las migraciones se ejecutan por separado con autorización. Render Free utiliza Brevo HTTPS con MAIL_TRANSPORT=brevo, BREVO_API_KEY y SMTP_FROM. Mantenga DIRECT_URL en el entorno de migración. Para el proxy de Vercel use VITE_API_URL=/api.

Referencias de configuración
https://render.com/docs/free
https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP
https://neon.com/docs/connect/connection-pooling
https://vercel.com/docs/routing/rewrites
