# Instalación limpia de ViracochaTyres en Neon

El titular confirmó la rama production, compute Primary, base neondb y rol neondb_owner del proyecto existente. Autorizó cuatro migraciones y exactamente 207 filas. El 17 de diciembre se revisó el informe privado neon-check-1797516504414.json con PostgreSQL 16.15 local y 18.7 tanto directo como agrupado. El destino entonces tenía cero objetos contabilizados y cero rutinas públicas, con permiso de creación. La rama y el compute proceden del panel confirmado por el titular. El script fija la huella del host directo, compara el host agrupado normalizado y comprueba la identidad SQL antes de cargar. Un nombre de base por sí solo no prueba la rama.

## Selección autorizada

| Tabla | Origen | Copiar | Criterio |
|---|---:|---:|---|
| Role |9|9|Roles del sistema|
| Permission |36|36|Permisos de la API|
| RolePermission |139|139|Matriz comprobada contra el backend|
| User |9|1|Administrador Principal con ID y hash Argon2id originales, sin tokens ni bloqueos|
| UserRole |9|1|Su única asignación SUPERADMIN, con 36 permisos|
| Category |5|5|Catálogo aprobado|
| Brand |16|16|Catálogo aprobado|
| Setting |0|0|No hay valores almacenados|
| Counter |9|0|Todos a cero. nextNumber los inicializa al primer uso|
| Warehouse, Sector, Location |3, 7, 20|0|Estructura de demostración excluida|
| Customer, CashSession |1, 1|0|Sin clientes ni caja de prueba|
| RefreshSession, AuditLog |27, 47|0|Permanecen en el origen|
| Otros 22 modelos |0|0|Sin operaciones comerciales ni inventario|

Prisma registra cuatro filas propias en _prisma_migrations. No se copian las filas de historial antiguas. El respaldo completo conserva la base de desarrollo. No hay secuencias, funciones ni triggers propios en las cuatro migraciones. La aplicación usa contadores y UUID. Las restricciones se crean al ejecutar el SQL versionado. El depósito real y sus ubicaciones deberán registrarse antes de operar con existencias.

## Procedimiento histórico ya ejecutado. No repetir la carga

1. Desde backend, `node scripts/neon-install.js --plan` verifica la huella del archivo, los cuatro checksums de SQL, su estado de aplicación en origen, las asignaciones y los permisos. El archivo privado backups/neon-plan.json fija el respaldo e identifica el destino sin contener contraseñas. No volver a generarlo para sortear una discrepancia.
2. Confirmar en Neon → Dashboard → Connect que el origen de las URL privadas sigue siendo el indicado. No introducir cambios concurrentes durante la instalación. `node scripts/neon-install.js --check` solo acepta un destino vacío. La verificación previa está incluida en la carga.
3. Una sola ejecución autorizada desde backend en la terminal normal con acceso a la red, `node scripts/neon-install.js --apply-207`. La CLI recibe la conexión directa únicamente en el proceso hijo. Ejecuta prisma migrate deploy, sin seed ni reset. La API continúa usando el entorno local por defecto.
4. Las migraciones y la carga no comparten transacción. El segundo paso bloquea las tablas de la aplicación, exige que estén vacías y usa una transacción SERIALIZABLE. Comprueba todas las filas autorizadas y el resto de los recuentos antes del COMMIT. Abre una conexión nueva mediante PrismaPg agrupado. Ante fallo, revisar el informe privado antes de intervenir. No repetir la instalación ni borrar tablas. Si el esquema quedó aplicado, reconciliar el historial y preparar una recuperación específica.
5. Con instalación confirmada, `node scripts/neon-install.js --verify` permite contrastar el contenido mientras siga en estado inicial. Tras el primer acceso se admiten eventos de seguridad y sesiones nuevas. No se admiten registros comerciales. Esta comprobación inicial deja de ser apropiada tras el primer registro real.
6. Desde backend, `node scripts/neon-smoke.js` ejecuta la comprobación anterior y arranca la API compilada y el frontend dist con /api en http://127.0.0.1:34917. El proceso usa una clave JWT efímera, la conexión agrupada y una carpeta de ejecución separada. Requiere las compilaciones locales actuales. Nest sincroniza los metadatos RBAC al iniciar. Se prueban readiness, Swagger, catálogo vacío, protección y compatibilidad de los campos de fotos con arreglos de texto sin insertar productos. Abrir /login en una ventana privada, completar CAPTCHA, ingresar con el administrador existente y cerrar sesión desde el menú en menos de diez minutos. El historial y las sesiones de ese acceso se conservan. El verificador comprueba eventos y credencial y apaga el proceso. No ingresar contraseñas por terminal o chat.
7. Consultar los informes neon-install y neon-smoke dentro de backups. No distribuir volcados ni informes privados. Una prueba de tipo de columna no certifica una subida real y persistencia de fotos. Reservar esa prueba para una rama de QA autorizada o el primer producto real.

La [matriz de Prisma ORM 7](https://docs.prisma.io/docs/orm/v7/reference/supported-databases) incluye PostgreSQL 16 y 18. Se sigue la [configuración de Neon para Prisma](https://www.prisma.io/docs/orm/overview/databases/neon) con conexión directa para CLI y agrupada para el cliente. Mantener backend/.env local separado de las futuras variables de producción.


## Cierre de Neon · 17 de diciembre de 2026

Fase concluida. Informes privados revisados en backups, sin publicar su contenido sensible.

- neon-install-1797517181417 confirmó las cuatro migraciones, la transacción de 207 filas y persistencia por conexión agrupada. 38 claves foráneas, 16 controles CHECK y 47 índices secundarios.
- neon-install-1797517360154 confirmó la relectura independiente de las 207 filas y el esquema. El modo verify no realiza COMMIT de carga. No había sesiones ni auditorías importadas.
- neon-smoke-1797517350691 confirmó readiness, 105 rutas de Swagger, catálogo vacío, protección de acceso, login, logout y conservación de la credencial. El titular confirmó CAPTCHA e ingreso al panel. La API se ejecutó localmente contra Neon. Se comprobaron las dos columnas de fotos con datos en memoria, sin registrar un producto comercial.

No repetir la instalación. El origen local permanece separado. Antes de exposición pública, acordar con el titular una rotación del SUPERADMIN desde la sesión autenticada, guardar la nueva clave en su gestor privado, comprobar la revocación de sesiones y verificar el nuevo ingreso. Sin autorización específica no se cambia la contraseña.
