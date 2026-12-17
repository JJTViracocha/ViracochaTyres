# Preparación de despliegue

**Estado actual**. No hay despliegue confirmado. No se crearon recursos ni se publicaron cambios. Antes de usar los comandos del apartado local, confirme que se trata de infraestructura de ensayo y que la base de datos destino es la autorizada.

## GitHub y seguridad

La carpeta .git está vacía en esta copia. GitHub CLI detecta una cuenta activa pero no pudo validarla. En el clon auténtico comprobar git status --short, git remote, git branch -a y git log -5 --oneline. Usar git ls-files y git log --all --name-only --format= con filtros de nombres privados, sin imprimir contenido sensible. Revisar también historial mediante un analizador de secretos con salida censurada. Si alguna clave estuvo versionada, coordinar su rotación y revocación antes de publicar. No reescribir el historial automáticamente.

No incluir claves, CREDENCIALES_INICIALES.txt, archivos de entorno, respaldos, certificados ni material de QA en el repositorio o las imágenes. El generador de Secret de Kubernetes requiere un entorno local privado. No publicar la salida completa de kubectl kustomize o docker compose config.

## Plataformas

La conexión agrupada de Neon y la directa se identificaron en privado. No se copiaron a la configuración local. Confirmar el destino antes de asignar las variables de Render. En el Blueprint DATABASE_URL y DIRECT_URL se introducen de forma privada. Verificar que corresponden a la misma rama y base. La imagen aplica db:setup al inicio. No usarla con una base sin revisar ni sin respaldo.

5. Preparación de publicación separada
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

## Infraestructura local

Consulte GUIA_DOCKER_KUBERNETES.md para las instrucciones actuales.
