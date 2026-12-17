# Auditoría de ViracochaTyres · 17 de diciembre de 2026

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

El informe privado vtqa34c82713d505 registró éxito con Docker 29.10.2 y tres imágenes reutilizadas. Pasaron Compose aislado, inspección de metadatos, historial y 28 capas únicas, backend con Prisma y Argon2, cuatro migraciones, comunicación web/API/PostgreSQL con CAPTCHA y RBAC, sesión CLIENTE con CSRF, renovación y cierre, persistencia de producto y foto tras reinicio y puerto 10000. El ensayo del puerto fue local. No se probó Render.

Se sustituyó una contraseña local coincidente en backend/.env.example por un valor ficticio. Revisar historial antes de subir. Desde la raíz ejecutar `python3 scripts/github-private.py --publish` con la cuenta de GitHub prevista. Antes de exponer el backend, coordinar la rotación del SUPERADMIN con el titular. Render usa Dockerfile en la raíz y /api/health/ready. Una vez confirmado el origen HTTPS de Render, generar frontend/vercel.json desde frontend con RENDER_API_ORIGIN y node scripts/configure-vercel.mjs. Usar VITE_API_URL=/api.

**Resultado parcial.** El alcance externo confirmado es una demostración académica sin actividad comercial. Se completó la instalación selectiva en Neon. No se ha publicado la web ni la API. El administrador comercial no fue modificado y su cuenta se verificó en el respaldo local.

## Actualización de conectividad

SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción.

El destino configurado local es localhost:5434/viracochatyres. Las dos conexiones privadas a neondb coinciden en rol y destino normalizado. El titular confirmó production, Primary y neondb_owner. El diagnóstico evita el arranque de Nest para impedir escrituras de sincronización RBAC. Las conexiones desde el sandbox fallaron antes de autenticar. Desde el host sí funcionaron.

## Arquitectura y continuidad

Se conserva React con Vite, TypeScript, Tailwind y Axios. NestJS ofrece REST y OpenAPI. Prisma 7 usa el adaptador pg. El esquema contiene 38 modelos y cuatro migraciones SQL con 38 referencias y controles de cantidades, estados y montos. La configuración privada local apunta a loopback en 5434. El informe del host identificó PostgreSQL 16.15 local y PostgreSQL 18.7 en Neon. La conexión directa se reserva para migraciones y respaldos. Los scripts de seed y reset permanecen fuera del arranque.

Se revisaron los informes históricos, las guías, los scripts recientes de QA y correo, las configuraciones de despliegue y los módulos relevantes. El historial, las diferencias y la autoría no se pudieron establecer. La carpeta .git visible está vacía y protegida. Las guías nuevas prevalecen sobre copias históricas en texto. Una revisión de patrones comunes de claves en candidatos y compilados no encontró coincidencias. Falta revisar el historial auténtico.

## Cambios y límites

- Se restringió claves a 0600. Se conservó el listado privado anterior en backups/previo.*/ y se creó un archivo de QA independiente a 0600 para ocho roles internos con cambio obligatorio. CLIENTE se probó mediante registro aislado. La prueba del rol SUPERADMIN pertenece a una base temporal. Nunca se recuperó la contraseña comercial.
- La recuperación usa Python 3 desde Nest, TLS o HTTPS según MAIL_TRANSPORT. Se valida el origen, se envía el token en el fragmento y solo se almacena su hash. El consumo es condicional, caduca a los 15 minutos y revoca sesiones. El límite de solicitud está configurado en tres por minuto. El proceso de envío es asíncrono y carece de cola persistente. Un reinicio durante la entrega puede interrumpirla. No hay cambio automático entre proveedores.
- La API ahora rechaza una llanta nueva en el registro de usadas con estado Vendida o Reservada. Se condicionan las escrituras al estado, ubicación y activación leídos. Se protegió además la desactivación por PATCH de una reservada. Falta comprobar carreras reales con varias conexiones.
- Product.photos y UsedTire.photos son arreglos en PostgreSQL. El navegador convierte JPEG, PNG o WebP a JPEG. La API comprueba cantidad, tamaño, cabecera y dimensiones y conserva ilustraciones existentes. Estas comprobaciones no decodifican todo el archivo ni sustituyen un análisis antimalware. El límite de cuatro fotos por registro y el transporte base64 requieren vigilar el espacio y el peso de las listas. Los PDF se generan en el cliente. No se identificó un depósito general de adjuntos privados. Falta probar persistencia tras reinicio y evaluar almacenamiento separado si crece el volumen.
- Nest escucha en 0.0.0.0 con PORT, salvo HOST explícito. QA restringe HOST a loopback y desactiva correo. La imagen predeterminada ejecuta la API como usuario node. Docker Compose y Kubernetes requieren una preparación de esquema independiente. Render usa Brevo HTTPS. Vercel requiere generar las reescrituras con el origen real.
- Se conservaron el asistente local, los permisos por tema y la identidad visual. Las pruebas incluyeron rechazo de una orden destructiva y de consultas sin privilegio. Falta revisar exhaustivamente cada combinación de usuario, recurso y operación, adjuntos, dependencias, importaciones y acceso visual.

Consulte [pruebas](RESULTADOS_PRUEBAS.md), [plan](PENDIENTES_REALES.md), [respaldo](PLAN_BACKUP_RESTORE.md) y [matriz](MATRIZ_CUMPLIMIENTO_20_REQUISITOS.md).


## Neon y respaldo verificado

El informe del host y la revisión del archivo confirman 39 tablas locales contando el historial. Los cuatro SQL coinciden por SHA-256 con los registros de migración terminados y no revertidos. La única cuenta seleccionada está activa, tiene hash Argon2id, carece de dependencia de cliente y recibe todos los permisos mediante SUPERADMIN. Las cinco categorías y 16 marcas fueron aceptadas expresamente. El contenido local queda intacto.

[Plan de migración](PLAN_MIGRACION_NEON.md). La autorización comprende 207 filas y cuatro migraciones, sin autorización para limpiar ni sobrescribir. Commit y relectura confirmados por los informes de la terminal del titular.


## Cierre de Neon · 17 de diciembre de 2026

Fase concluida. Informes privados revisados en backups, sin publicar su contenido sensible.

- neon-install-1797517181417 confirmó las cuatro migraciones, la transacción de 207 filas y persistencia por conexión agrupada. 38 claves foráneas, 16 controles CHECK y 47 índices secundarios.
- neon-install-1797517360154 confirmó la relectura independiente de las 207 filas y el esquema. El modo verify no realiza COMMIT de carga. No había sesiones ni auditorías importadas.
- neon-smoke-1797517350691 confirmó readiness, 105 rutas de Swagger, catálogo vacío, protección de acceso, login, logout y conservación de la credencial. El titular confirmó CAPTCHA e ingreso al panel. La API se ejecutó localmente contra Neon. Se comprobaron las dos columnas de fotos con datos en memoria, sin registrar un producto comercial.

No repetir la instalación. El origen local permanece separado. Antes de exposición pública, acordar con el titular una rotación del SUPERADMIN desde la sesión autenticada, guardar la nueva clave en su gestor privado, comprobar la revocación de sesiones y verificar el nuevo ingreso. Sin autorización específica no se cambia la contraseña.


## Docker y Compose

Se mantiene un Dockerfile multietapa con frontend Nginx sin privilegios en 8080, backend de herramientas y runtime recortado para producción. La última etapa production es el destino de Render. El backend toma PORT y mantiene el healthcheck de readiness. Se ajustó targetPort de la web en el manifiesto local para preservar el servicio en 80. La API de Compose permanece en la red interna. El frontend y PostgreSQL se publican solo en loopback. La migración de una base nueva de Compose es una tarea independiente del perfil tools.

La prueba de Docker tiene un nombre, volumen, puertos y claves efímeras propios. El informe está en backups/vtqa…/result.json. La compilación host y las pruebas del escáner están documentadas en RESULTADOS_PRUEBAS.md. La sesión restringida no obtuvo acceso al daemon. No se tocó el volumen existente ni se repitió la instalación de Neon.


## Corrección de la imagen de API

Los dos fallos de construcción se debieron a referencias .ts en el cliente Prisma compilado. Se adelantó la copia de tsconfig.json a la instalación y se fijó la generación de rutas CommonJS sin extensión. Las comprobaciones de dependencias nativas, adaptación PostgreSQL y resolución de los siete módulos relativos pasaron en la reproducción corregida. No hubo cambios de versiones, credenciales ni datos. La imagen real requiere validación con el daemon de Arch. Ver RESULTADOS_PRUEBAS.md y GUIA_DOCKER_KUBERNETES.md.


## Actualización de Docker tras la construcción real

El host confirmó la corrección de Prisma, las siete pruebas del backend y la construcción de las tres imágenes del proyecto vtqa0f5bfc44fdf8. El flujo de exportación del backend se cerró antes de que el escáner pudiera leer el TAR. El motivo del cierre no quedó registrado. No se confirmó filtración ni se rotaron credenciales. La suite debe continuar con las mismas imágenes en un proyecto aislado. Revisar los resultados antes de considerar cualquier publicación. Véanse RESULTADOS_PRUEBAS.md y GUIA_DOCKER_KUBERNETES.md.
