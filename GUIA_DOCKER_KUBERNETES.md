# Ejecución alternativa en Arch Linux

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

El informe privado vtqa34c82713d505 registró éxito con Docker 29.10.2 y tres imágenes reutilizadas. Pasaron Compose aislado, inspección de metadatos, historial y 28 capas únicas, backend con Prisma y Argon2, cuatro migraciones, comunicación web/API/PostgreSQL con CAPTCHA y RBAC, sesión CLIENTE con CSRF, renovación y cierre, persistencia de producto y foto tras reinicio y puerto 10000. El ensayo del puerto fue local. No se probó Render.

## Continuar con imágenes existentes

Para las imágenes construidas en vtqa0f5bfc44fdf8 ejecute desde la raíz, en la terminal normal del equipo:

```bash
python3 scripts/docker-check.py --reuse-images vtqa0f5bfc44fdf8
```

El verificador exige un informe anterior con las tres construcciones y el backend probado. Comprueba las etiquetas de proyecto y servicio, identifica las imágenes y genera un override privado para un proyecto nuevo. Quita las instrucciones de construcción y fija pull_policy en never para las tres imágenes propias. Si falta una imagen o hay una discrepancia se detiene. PostgreSQL 16 sigue siendo un servicio independiente de QA. No se deben reutilizar redes, puertos, contraseñas o volúmenes del origen.

La exportación usa la salida binaria de docker image save por ID y un archivo temporal protegido en el sistema de archivos de backups. Se comprueban el usuario, las variables, el historial, la configuración, el número de capas y el contenido. Los objetos compartidos se identifican por digest. Los archivos se leen sin extraerlos. No se publica el TAR y cada archivo temporal de inspección se libera al terminar. Reserve espacio suficiente en el disco del proyecto y en el almacenamiento del daemon. El escaneo no sustituye una auditoría exhaustiva de secretos.

En un fallo, operation identifica el comando o etapa, checkingImage la imagen y exportBytes el avance de la exportación. Cuando Docker permita leer el TAR, layerIndex comienza en cero. layerDigest y file señalan el objeto y la ruta examinados. Solo finding indica una detección de contenido o ruta. priorBlob recoge una coincidencia con el objeto de la incidencia del día 17. No publique los informes. Una exportación fallida impide iniciar la suite y no permite certificar las imágenes.

## Verificación de Docker con aislamiento

Desde la raíz ejecute `python3 scripts/docker-check.py --backend-first` en la terminal del propietario. El primer paso construye solo el destino production del backend. Se prueba la imagen por ID con usuario node, red desactivada, sistema de archivos de solo lectura y sin cargar credenciales ni iniciar la base. La prueba comprueba archivos compilados, clave efímera, Argon2id, PrismaPg, Prisma Client y AppModule. Si las siete marcas de éxito están presentes, se reutiliza la imagen y se pasa al migrador, frontend y la suite completa. Sin parámetros se aplica el mismo orden.

Para detenerse tras la imagen del backend, ejecute `python3 scripts/docker-check.py --backend-only`. El resultado de ese modo se identifica con backendOnly=true y no certifica la suite completa. Para concluir Docker se requiere backendOnly=false, backendVerified=true, ok=true y las comprobaciones integrales en passed.

La opción `--config-only` valida el Compose resuelto sin necesitar el daemon. Cada ejecución crea un proyecto vtqa independiente, un directorio 0700 en backups y un archivo de variables 0600. No se leen conexiones privadas para configurar los contenedores. El escáner compara patrones de credenciales locales en memoria. No se usa Neon.

La comprobación completa necesita un contexto Docker local Unix, acceso a registros de imágenes y npm, puertos libres y espacio para almacenar temporalmente cada imagen. Examina las tres imágenes construidas, su configuración, historial y capas. Busca nombres privados, claves conocidas y patrones de tokens. Un resultado favorable se limita a los patrones examinados. El registro operativo queda en backups/vtqa…/result.json sin claves. No publique el directorio ni la salida sin filtrar de docker inspect o compose config.

El script arranca PostgreSQL 16 en una red privada, verifica que la base vtqa esté vacía y ejecuta las cuatro migraciones una vez en ese volumen. Comprueba API y web por Nginx, rutas SPA, acceso anónimo denegado, sesión de una cuenta CLIENTE recién registrada en QA, cookies, rechazo sin CSRF, renovación y cierre de sesión. Inserta en esa base un artículo sintético con el logo como foto y lo lee por la API antes y después de detener e iniciar los tres servicios. Prueba además PORT=10000 con la misma imagen de API. Al finalizar correctamente deja detenidos sus servicios y conserva el volumen. Los contenedores efímeros de migración y prueba de puerto se retiran después de ejecutarse. No se eliminan contenedores previos.

Si falla, revise stage, failedImage, exitCode, diagnostic y line cuando estén disponibles. Las imágenes se construyen una a una para ubicar el error. El informe solo guarda códigos, módulos, pasos y ubicaciones reconocibles. La comprobación de runtime marca cada etapa con VT_CHECK. Un fallo de importación mantiene bloqueada la imagen.

Para el incidente vtqa70df4ab3cd98, `python3 scripts/docker-diagnostics.py` intenta recuperar el historial previo de BuildKit y contar recursos con la etiqueta del proyecto sin alterarlos. Los tres registros ya se recuperaron. Las pruebas posteriores no vuelven a consultarlos. Los valores null indican falta de acceso. No equivalen a cero recursos. El inventario por etiquetas no incluye caché compartida de BuildKit. No limpie recursos únicamente por similitud de nombre.

Si falla, revise stage y reason. Para detener solo la prueba fallida, asigne a QA el identificador vtqa del informe, sin puntos suspensivos. Desde la raíz use `docker compose -p "$QA" -f docker-compose.yml --env-file "backups/$QA/.env" --profile app stop`. No use down -v ni prune. No cambie permisos del socket para resolver un bloqueo del sandbox.

## Compose local

Docker y Compose están instalados. Verifique el acceso con `systemctl is-active docker` y `docker info` desde la terminal del propietario. No cambie el socket a permisos públicos. El contenedor de PostgreSQL 16 conserva los datos en viracochatyres_pgdata. Un cambio de contraseña en el entorno no actualiza un volumen existente.

En la raíz, para una instalación independiente, prepare .env privado con permisos 0600 a partir de .env.example. Use dos valores aleatorios hexadecimales independientes de 48 bytes para POSTGRES_PASSWORD y JWT_ACCESS_SECRET. Para un volumen existente obtenga la contraseña original del gestor privado. El puerto 5434 solo se publica en la interfaz local. Para un ensayo use un nombre de proyecto y puerto libres. Compruebe el destino antes de ejecutar el paso de migración.

```bash
docker compose --profile app --profile tools config --quiet
docker compose --profile app --profile tools build
docker compose up -d --wait postgres
# Solo sobre base nueva o con respaldo restaurado y autorización
docker compose --profile tools run --rm --no-deps migrate
docker compose --profile app up -d --wait
docker compose --profile app ps
curl -fsS http://localhost:8080/api/health/ready
curl -fsS -o /dev/null http://localhost:8080/recuperar
docker compose --profile app stop
```

Para reiniciar sin migraciones use el mismo comando up con el perfil app. Revise localmente los logs del servicio que falle sin compartir su contenido sensible. Nginx sirve React y reenvía /api a backend:3000. El puerto del host se configura con WEB_PORT y el interno de Nginx es 8080. Utilice localhost como origen del navegador. El servicio migrate usa la etapa backend con Prisma CLI. Reserve el perfil tools para la compilación y la ejecución puntual del migrador. No use up con todos los perfiles.

## Imagen de producción

Render construirá desde la raíz con el Dockerfile predeterminado, destino production. Para construirlo manualmente se puede usar `docker build --target production -t vt-api:production .`. La etapa final usa Node 22 con usuario node, dependencias podadas, dist con Prisma Client y el transporte Python de correo. Inicia node dist/main.js. No contiene el seed, scripts de instalación ni archivos de migración del proyecto. Las variables DATABASE_URL agrupada, JWT_ACCESS_SECRET, APP_URL, CORS_ORIGINS y correo se configuran en ejecución en el panel. No pasar secretos mediante ARG, ENV de la imagen o VITE_*. DIRECT_URL se reserva para la CLI fuera de la API. No ejecutar el instalador de Neon.

La base del Compose es independiente. No se conecta a Neon. La prueba de PORT es local y no acredita una publicación en Render. Un futuro ensayo de la imagen con Neon debe considerar que el arranque sincroniza RBAC y requerirá autorización.

## Kubernetes local opcional

No se detectaron kubectl, Minikube ni Kind. El sistema indicó 7,6 GiB totales y 1,8 GiB disponibles. Libere memoria antes de reservar 3 GiB. En Arch revise la disponibilidad con `pacman -Si minikube kubectl` y, si ambos están disponibles y aprueba la actualización del sistema, use `sudo pacman -Syu --needed minikube kubectl`. Docker debe responder primero.

Cree deploy/.env privado a partir de deploy/.env.example con secretos independientes y conserve los valores mientras exista el PVC. Kustomize genera el Secret. No comparta la salida de kubectl kustomize. Ejecute desde la raíz en un perfil nuevo de pruebas.

```bash
minikube start -p vt-local --driver=docker --cpus=2 --memory=3072
docker build --target backend -t vt-api:local .
minikube -p vt-local image load vt-api:local
docker build --target frontend -t vt-web:local .
minikube -p vt-local image load vt-web:local
kubectl --context vt-local apply -k deploy
kubectl --context vt-local -n viracochatyres rollout status deployment/postgres
# Solo para el primer esquema vacío de QA
kubectl --context vt-local apply -k deploy/migration
kubectl --context vt-local -n viracochatyres wait --for=condition=complete job/vt-migrate --timeout=180s
kubectl --context vt-local -n viracochatyres rollout status deployment/backend
kubectl --context vt-local -n viracochatyres get pods,svc,pvc
kubectl --context vt-local -n viracochatyres port-forward svc/frontend 8080:80
```

El Job tiene cero reintentos. Revise su estado antes de preparar otro con nombre nuevo para migraciones posteriores. El acceso local por port-forward prescinde de Ingress. Pruebe la misma URL de salud, reinicie un pod de QA y verifique la persistencia antes de darlo por operativo. Análisis YAML realizado, clúster y comandos pendientes.
