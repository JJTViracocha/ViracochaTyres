# Resultados del 17 de diciembre de 2026

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

El informe privado vtqa34c82713d505 registró éxito con Docker 29.10.2 y tres imágenes reutilizadas. Pasaron Compose aislado, inspección de metadatos, historial y 28 capas únicas, backend con Prisma y Argon2, cuatro migraciones, comunicación web/API/PostgreSQL con CAPTCHA y RBAC, sesión CLIENTE con CSRF, renovación y cierre, persistencia de producto y foto tras reinicio y puerto 10000. El ensayo del puerto fue local. No se probó Render.

Entorno restringido en Arch Linux. Node 25.2.1, npm 11.7.0, Prisma 7.10.1, herramientas PostgreSQL 18.7, Docker 29.10.2, Compose 5.8.1 y Git 2.56.1. Las imágenes especifican Node 22 y PostgreSQL 16. Esas versiones en contenedores no se ejecutaron.

| Evidencia reproducible | Resultado observado |
|---|---|
| Ambos paquetes, npm ls --depth=0, npm run lint y npm run build | Éxito. Lint usa TypeScript. Vite advierte de fragmentos mayores a 500 kB. También se compiló con VITE_API_URL=/api. |
| backend, node_modules/.bin/prisma validate | Esquema válido. |
| backend, npm test | 10 casos Node y 4 Python aprobados. OpenAPI con 105 rutas, 134 operaciones y 43 esquemas. |
| backend, QA_PDF=1 npm run test:auth:pg | Éxito. PostgreSQL temporal monousuario, cuatro migraciones SQL, Prisma con adaptador de ensayo y Nest en memoria. Axios usa transporte de prueba. No hubo HTTP por red. |
| scripts/auth-postgres.js y roles-postgres.js | Readiness 503 antes de la última migración y 200 después, docs-json, CAPTCHA, bloqueo al tercer fallo, 429, JWT, rotación, revocación, CSRF, cambio obligatorio y permisos seleccionados para nueve roles. Recuperación con transporte sustituido, token vencido y reutilización rechazados. |
| scripts/trade-postgres.js | Cliente, proveedor, depósitos, producto, compra local, recepción parcial y completa, transferencia, ventas, pago excedido rechazado, recibos, garantía, devolución, reserva, cotización, gastos, caja y asistente. Rechazó venta sin existencias y gasto en caja cerrada. |
| Llantas usadas | Tres altas inválidas rechazadas, alta válida 201, JPEG leído por GET, transición manual a vendida rechazada, edición y eliminación de foto verificadas, baja y restauración aprobadas. |
| scripts/report-pdf-test.js y bash scripts/check-report.sh desde raíz para la segunda prueba | 17 respuestas de reportes de QA convertidas con el exportador real y logo. pdfinfo verificó páginas. Prueba independiente de ventas con lectura de texto. Pendiente revisión visual. |
| npm run qa:create y npm run qa:start | Creación y login aislado aprobados. El arranque normal de QA no se completó. |
| npm run smtp:check | Faltan variables SMTP y APP_URL en el entorno normal. |
| SMTP local | SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción. |
| backup-verified.js local y neon | EPERM y EAI_AGAIN respectivamente. Intento inicial bloqueado. Ver el cierre posterior del host. |
| npm audit en ambos | EAI_AGAIN. Sin dictamen de vulnerabilidades. |
| Docker y Kubernetes | Compose config --quiet pasó con parámetro de ejemplo. Docker info y build sin acceso al daemon. js-yaml leyó nueve documentos base, el Job, Kustomizations y render.yaml. Sin validación del API Kubernetes. |
| Git y gh | Sin repositorio visible. gh auth status falló. Prueba de exclusiones con Git temporal correcta. No hubo commit ni push. |
| configure-vercel.mjs en temporal | Rechazó dominio ajeno a Render y generó reglas /api y SPA con host ficticio. |
| Firefox sin interfaz | Falló con código 139 incluso en blanco. No se verificaron 375, 768 ni 1366 px. |
| Producción | Sin URL pública ni pruebas externas. |

No se ejecutó test:e2e por falta de servidor aislado accesible y token QA. Los ensayos temporales no prueban concurrencia real, entrega de correo, rendimiento con datos comerciales ni continuidad tras reinicio.

## Comprobación de Neon

Prisma 7.10.1 validó el esquema. backend/.env contiene DATABASE_URL local y no define DIRECT_URL. La CLI prefiere DIRECT_URL y el adaptador PrismaPg de la API toma DATABASE_URL. Las URL privadas de Neon son directa y agrupada, con TLS y channel binding solicitado. No se cambiaron las conexiones activas.

El diagnóstico local devolvió EPERM. La conexión directa con pg y la agrupada con Prisma devolvieron EAI_AGAIN. No se descargó ningún respaldo real. Los informes de diagnóstico se guardaron en backups/ con permisos 0600. Se comprobó la sintaxis de los tres scripts JS y del ensayo Bash. En PostgreSQL temporal monousuario se verificaron la consulta de catálogo en modo de solo lectura y la estabilidad de la huella de comparación. Cambios en un rol y en una credencial sintética fueron detectados. El ensayo posterior del host se documenta a continuación.


## Actualización de Neon tras la prueba del titular

- Informe de las 10:08 de La Paz. Local 16.15, Neon 18.7 directo y agrupado. Ambos destinos remotos consistentes, esquema public, permiso de creación y sin tablas visibles. Respaldo y restauración marcados correctos. SHA-256 del archivo verificado independientemente.
- scripts/neon-install.js --plan pasó con 207 filas. Los valores del administrador se compararon en memoria. Las cuatro migraciones locales coincidieron con el historial del respaldo.
- scripts/neon-rehearsal.js pasó en PostgreSQL 18.7 monousuario. Se aplicaron los cuatro SQL en un clúster aislado, se insertaron 207 filas con identidad y credencial sustituidas por datos sintéticos y se volvieron a leer tras confirmar la transacción. Se comprobaron 38 claves foráneas, 16 restricciones CHECK, 47 índices secundarios y dos columnas de fotos text[]. No se ejecutó la CLI de despliegue en ese ensayo.
- El intento autorizado desde el sandbox falló con EAI_AGAIN en la primera consulta de identidad. No alcanzó la aplicación de migraciones. La ejecución desde el host se verificó posteriormente.


## Cierre de Neon · 17 de diciembre de 2026

Fase concluida. Informes privados revisados en backups, sin publicar su contenido sensible.

- neon-install-1797517181417 confirmó las cuatro migraciones, la transacción de 207 filas y persistencia por conexión agrupada. 38 claves foráneas, 16 controles CHECK y 47 índices secundarios.
- neon-install-1797517360154 confirmó la relectura independiente de las 207 filas y el esquema. El modo verify no realiza COMMIT de carga. No había sesiones ni auditorías importadas.
- neon-smoke-1797517350691 confirmó readiness, 105 rutas de Swagger, catálogo vacío, protección de acceso, login, logout y conservación de la credencial. El titular confirmó CAPTCHA e ingreso al panel. La API se ejecutó localmente contra Neon. Se comprobaron las dos columnas de fotos con datos en memoria, sin registrar un producto comercial.

No repetir la instalación. El origen local permanece separado. Antes de exposición pública, acordar con el titular una rotación del SUPERADMIN desde la sesión autenticada, guardar la nueva clave en su gestor privado, comprobar la revocación de sesiones y verificar el nuevo ingreso. Sin autorización específica no se cambia la contraseña.


## Docker · comprobaciones del 17 de diciembre

| Prueba | Resultado |
|---|---|
| Compose 5.8.1 con perfiles app y tools | config --quiet aprobado. docker-check.py --config-only validó aislamiento, puertos locales, destino, volumen, red y etapas de construcción. |
| Exclusiones | Git temporal confirmó 17 rutas excluidas y mantuvo los cuatro SQL, ejemplos, Dockerfile y verificador. |
| Compilación fuera del daemon | En un directorio temporal con Node 25, npm offline encontró restricciones de caché de Prisma y spawnSync en el postinstall de esbuild. Se usó HOME temporal para generar Prisma, se compiló Nest y se ejecutó npm prune --omit=dev --ignore-scripts. AppModule, Argon2 y PrismaPg cargaron en modo producción con clave efímera. React compiló con VITE_API_URL=/api después de npm ci --offline --ignore-scripts. No equivale a la construcción de Node 22 dentro de Docker. |
| Escaneo de secretos | Tres pruebas de archivos de capas sintéticas correctas, una limpia y dos con marcadores que se rechazaron. Se revisaron 184 archivos dist de la compilación temporal sin coincidencias de los patrones buscados. |
| Build de Docker | El directorio de configuración por defecto era de solo lectura. Con DOCKER_CONFIG temporal, Docker devolvió permiso denegado en /var/run/docker.sock. No se construyeron imágenes desde el sandbox. |
| Ejecución local | El sandbox tampoco permitió reservar puertos. No consta todavía el informe completo de la terminal del titular. |

Pendiente ejecutar python3 scripts/docker-check.py en la raíz del proyecto desde Arch. Solo un informe con ok=true y las comprobaciones de construcción, capas, salud, persistencia y puerto dinámico permite cerrar la fase. Los informes configOnly solo validan configuración.


## Incidencia de Docker del 17 de diciembre, 10:38–10:40 de La Paz

El informe privado vtqa70df4ab3cd98 confirmó Compose aislado y Docker Engine 29.10.2. La ejecución falló en build antes de solicitar up o ejecutar migraciones. El script anterior descartaba stdout y stderr después de clasificar algunos errores. El directorio de QA solo contenía .env y result.json antes del diagnóstico.

El diario del daemon del host muestra npm ci, build de cliente y servidor, poda de dependencias y, a las 10:39:59, fallo de Solve con código 1 al cargar los módulos mediante node -e en runtime 5/5. Los mensajes de salud de sesión corresponden a BuildKit. La advertencia de lectura de memory.events no prueba agotamiento de memoria. Las tres referencias de Buildx se identificaron por ruta, Dockerfile, hora y destino. Los registros se recuperaron más adelante mediante la terminal del titular.

Se reemplazó la prueba de carga por un archivo CommonJS ejecutado como node. Verifica la lectura de los artefactos, Argon2id, PrismaPg, el cliente generado y AppModule, sin conectar a una base. Se compiló anteriormente el artefacto local en una carpeta temporal. La nueva comprobación pasó allí usando Node 22.22.1 integrado en Electron (modo Node) y Node 25.2.1. La prueba antigua también pasó fuera del contenedor, por lo que no se ha demostrado la causa interna del fallo en la imagen. Tres pruebas del filtro de diagnósticos y la validación de Compose pasaron. No se han eliminado recursos.

La construcción, inspección de capas, servicios, salud y persistencia de la versión corregida siguen pendientes de un informe completo del host.


## Causa raíz confirmada y corrección del backend

Se revisaron los tres registros de BuildKit de vtqa70df4ab3cd98 y el informe de vtqaefefcfb261ce. El primer intento falló en /app/dist/generated/prisma/client.js:40:29 con MODULE_NOT_FOUND y Cannot find module './internal/class.ts'. El migrador y el frontend no registraron ese error. Se informaron dos imágenes y cero contenedores, redes o volúmenes con etiqueta del proyecto original. El segundo intento falló en el mismo paso runtime 5/5 y el mismo módulo, después de DIST, JWT, ARGON2 y PRISMA. CLIENT fue la primera comprobación fallida. La línea 61 del informe es el manejador Python, no la fuente de la excepción.

Se reprodujo el orden anterior en un directorio temporal. npm ci lanza prisma generate desde postinstall, cuando el Dockerfile aún no había copiado tsconfig.json. Con Prisma 7.10.1 y el generador prisma-client en cjs, src/generated/prisma/client.ts:18 importaba ./internal/class.ts. Nest generaba internal/class.js y mantenía require("./internal/class.ts") en el JS. Con tsconfig.json disponible se generaron rutas sin extensión. La opción explícita importFileExtension vacía también produjo rutas sin extensión de manera independiente.

Se adelantó la copia de tsconfig.json y se fijó importFileExtension en el bloque generator. El modelo relacional y las migraciones no cambiaron. Se reprodujo el fallo original con Node 22.22.1 integrado en Electron en modo Node. El mismo verificador pasó tras regenerar y compilar en limpio, con dependencias de producción ya podadas, usando Node 22.22.1 y 25.2.1. De siete require relativos del cliente, siete fallaban antes y ninguno falla después. Prisma validate, la configuración Compose y las cinco pruebas del diagnóstico y control de flujo pasaron. El control de flujo usa un doble de Docker. El intento real --backend-only de la sesión se detuvo por permiso denegado en el socket. Falta el informe del host con el Dockerfile corregido.


## Resultado del host vtqa0f5bfc44fdf8 · 17 de diciembre

Las tres imágenes se construyeron. El backend aislado pasó DIST, JWT, ARGON2, PRISMA, CLIENT, APP y RUNTIME. Esto confirma la corrección de la generación Prisma en la imagen. El informe se cerró a las 10:57:13.298 de La Paz con RuntimeError, código 1, sobre vtqa0f5bfc44fdf8-backend. La línea 61 era el manejador de errores de Docker. En el código ejecutado, la línea 174 solicitaba docker image save y la 175 iniciaba la lectura del TAR.

A las 10:57:13.239 el daemon registró un fallo al añadir blobs/sha256/66847c5804aa080d8c2d02e3013bcf8bcb97f46230dd55a666e41879537ea354 al TAR con el mensaje io: read/write on closed pipe. El objeto de exportación no identifica por sí solo un archivo de aplicación. El informe anterior no conservó el error del extremo receptor. No se determinó por qué se cerró el flujo. No hay evidencia de detección de una credencial ni de un falso positivo en esta ejecución. Ninguna imagen queda certificada hasta acabar el escaneo.

Corrección aplicada al verificador. Se exporta por ID a un descriptor binario privado en disco en lugar de usar -o en el directorio temporal predeterminado. El escáner comprueba la cantidad de capas frente a RootFS y distingue fallos de exportación, manifiesto y lectura de archivos. La prueba de directorio distingue la entrada de directorio var/backups sin contenido de archivos, enlaces y respaldos bajo esa ruta. Los contenidos siguen sujetos a los patrones de secretos. Los ID se comparan antes de ejecutar los servicios.

Cuatro pruebas sintéticas de exportación e inspección y cinco de diagnóstico y control de flujo pasaron. Compose 5.8.1 resolvió la configuración de reutilización con metadatos de prueba. La sesión restringida devolvió EPERM al reservar puertos y no permite acceder al daemon. Quedan pendientes la inspección real de todas las capas, arranque, comunicación, autenticación, persistencia y puerto dinámico. No se modificó Neon.
