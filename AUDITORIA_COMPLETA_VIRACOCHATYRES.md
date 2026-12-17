# Auditoría completa de ViracochaTyres

**Corte local del 16 de diciembre de 2026.** No habilitar operación comercial hasta verificar destinatario de base, respaldo, datos y servicios. La auditoría distingue entre el código probado en aislamiento y el estado de las instalaciones externas.

- [Instalación y ejecución](GUIA_INSTALACION_Y_EJECUCION.md)
- [Administración y respaldo](GUIA_ADMINISTRADOR.md)
- [Usuarios y roles](GUIA_USUARIOS_Y_ROLES.md)
- [Matriz de permisos](MATRIZ_DE_PERMISOS.md)
- [Resultados de pruebas](RESULTADOS_DE_PRUEBAS.md)
- [Despliegue](PREPARACION_DESPLIEGUE.md)
- [Continuación](PENDIENTES_CONTINUACION_CODEX.md)

## Matriz de requisitos

| Nº | Requisito | Estado | Evidencia | Archivos | Prueba | Resultado | Corrección |
|---|---|---|---|---|---|---|---|
| 01 | Objetivos | CUMPLE VERIFICADO | Objetivo general y cuatro específicos | README.md y secciones 02–03 | Cotejo con módulos | Cubren inventario, caja, ventas y control | Se formalizaron objetivos |
| 02 | Menú | PARCIAL | Navegación según permisos | F/layouts/AdminLayout.tsx y F/routes/AppRoutes.tsx | npm test | 19 enlaces cotejados, interacción visual pendiente | Prueba de correspondencia y redirección de perfil |
| 03 | CRUD y bajas | PARCIAL | active y restauración por ID | B/modules/contacts/contacts.module.ts y F/components/common/CrudPage.tsx | QA-PG | Cliente oculto, filtrado y restaurado con mismo ID, faltan más entidades | Filtros de bajas en API y botones por permiso |
| 04 | React | CUMPLE VERIFICADO | React 18 y rutas TSX | F/main.tsx, F/pages y F/services/auth.service.ts | lint, build y QA-PG | Compilación y servicios Axios válidos | Login, recuperación, CRUD y reportes conectados |
| 05 | NestJS | CUMPLE VERIFICADO | AppModule, guards y Prisma | B/app.module.ts y B/prisma/prisma.service.ts | build y QA-PG | Controladores ejecutados en memoria | Consultas selectivas, salud y diagnósticos |
| 06 | Validaciones | PARCIAL | Zod, DTO y CHECK | B/common/util.ts y B/modules, F/pages/admin | npm test y QA-PG | Rechazos de importes, fechas y claves verificados, cobertura incompleta | Teléfonos, precios, fechas y configuración |
| 07 | Reportes PDF | PARCIAL | Venta SQL y PDF real | B/modules/reports, F/utils/pdf.ts y scripts/check-report.sh | PDF y extracción de texto | Una página correcta, descarga visual pendiente | Filtros y permisos del selector |
| 08 | Gráficos | PARCIAL | Recharts y series PostgreSQL | F/components/charts/Charts.tsx y B/modules/dashboard/dashboard.service.ts | QA-PG y check-report.sh | Seis meses y neto correctos, falta render visual | Permisos en indicadores y pruebas de datos |
| 09 | Contraseñas | CUMPLE VERIFICADO | Tres niveles y Argon2id | F/components/auth/PasswordStrength.tsx y B/common/security.ts | npm test y QA-PG | Clave débil rechazada, hash y cambio comprobados | Niveles, longitud y revocación |
| 10 | Autenticación, permisos y CAPTCHA | PARCIAL | JWT, sesiones, cookies y CAPTCHA en servidor | B/modules/auth y F/pages/auth/Login.tsx | QA-PG y npm test | Login y refresh 200 en ambos esquemas, 403 sin permiso, nueve perfiles ensayados, falta navegador y cobertura exhaustiva | Eliminación de dependencia de columnas nuevas y desafío único |
| 11 | Tres intentos | PARCIAL | Bloqueo por cuenta durante 15 minutos | B/modules/auth/auth.service.ts | QA-PG y npm test | Tres fallos, acceso correcto rechazado durante bloqueo y aceptado al vencer fecha simulada, falta concurrencia PostgreSQL | Reinicio de contador y mensajes uniformes |
| 12 | Recuperación | PENDIENTE | Hash, expiración y consumo condicional | B/modules/auth/auth.service.ts, backend/scripts/send-reset.py y F/pages/auth/Recover.tsx | QA-PG, SMTP simulado y diagnóstico Brevo fallido | 202, 200, reutilización 400 y sesiones revocadas, falta entrega externa | Flujo web, correo TLS y migración |
| 13 | Logs y auditoría | CUMPLE VERIFICADO | Eventos de seguridad y CRUD | B/modules/audit/audit.module.ts y B/common/security.ts | QA-PG y npm test | Persistencia, IP, agente, fecha, usuario y exclusión de secretos verificados | Eventos nuevos y diagnóstico sanitizado |
| 14 | Móvil | PENDIENTE | Componentes adaptables | F/components/modals/Modal.tsx y F/pages/admin/Reports.tsx | Intento Firefox headless | No generó captura | Altura dinámica y desplazamiento |
| 15 | Swagger | PARCIAL | 105 rutas y 43 esquemas | backend/nest-cli.json y B/main.ts | openapi-test.js y QA-PG | docs-json 200, faltan detalles y UI | Inferencia de DTO y respuestas de login y refresh |
| 16 | GitHub | PENDIENTE | .git vacío en esta vista | .gitignore y README.md | git status, remote, branch y log | Historial y remoto inaccesibles | Exclusiones de secretos y guía |
| 17 | Despliegue gratuito | PARCIAL | Blueprint e imagen combinada | render.yaml, Dockerfile y B/main.ts | Análisis YAML | Configuración presente, sin publicación | Mismo origen, variables y límites SMTP |
| 18 | Docker | PARCIAL | Tres servicios y volumen | Dockerfile, deploy/nginx.conf y docker-compose.yml | compose config y ps | Configuración válida, socket denegado | Perfil app y healthchecks |
| 19 | Kubernetes | PARCIAL | Deployments, Services, ConfigMap, Secret generado y PVC | deploy/kubernetes.yaml y deploy/kustomization.yaml | YAML y relaciones | Selectores y probes comprobados, sin clúster | Recursos para Minikube |
| 20 | Agente inteligente | PARCIAL | Once consultas calculadas en PostgreSQL | B/modules/dashboard/assistant.ts y F/pages/admin/Assistant.tsx | QA-PG y build | Once 200, denegaciones 403 y 400 al pedir escritura, falta navegador | Intérprete local, permisos, límites y conversación |

## Estado vigente

 ACTUALIZACIÓN VIGENTE DEL 16/12/2026
La matriz A clasifica 5 requisitos como CUMPLE VERIFICADO, 12 PARCIAL y
3 PENDIENTE. Consultar RESULTADOS_DE_PRUEBAS.md para límites y reproducción.
• Se identificó una base local por DATABASE_URL y dos conexiones Neon al mismo
  destino, una agrupada y otra directa con SSL solicitado. No fue posible
  consultar sus catálogos ni verificar la propiedad. Ningún respaldo confirmado,
  ninguna limpieza y ninguna escritura en esas bases. Sin migraciones nuevas.
• El archivo privado contiene credenciales de transporte Brevo. El propietario
  confirmó el remitente oficial. El arranque local start:brevo carga sus valores
  en memoria y usa el origen local salvo APP_URL explícita. smtp:brevo falló por
  red o rechazo transitorio. No se envió correo. La entrega sigue pendiente.
• Ocho perfiles internos y CLIENTE. 36 permisos. Nuevos GERENTE, CONTADOR y
  AUDITOR. Las cuentas de QA inicial son ocho y se crearon en otro clúster
  temporal vacío. Login verificado, cambio obligatorio y archivo privado 0600.
  No sirven para el sistema comercial. El arranque normal de QA falló por sockets.
• La bitácora nueva identifica usuarios por ID, omite nombre y correo y limita
  los metadatos. Conserva IP y agente de usuario para auditoría restringida.
  No se han reescrito registros anteriores. Las conversiones en ventas exigen
  también sales.write. Las cotizaciones consultan condiciones sin leer ajustes.
• La API de empresa filtra claves desconocidas y valores de demostración. React
  usa valores oficiales de respaldo y sincroniza datos desde /public/company.
  Se retiraron horarios y ubicación ficticios de la interfaz. WhatsApp utiliza
  https://wa.me/59177278566. Se conservó el logotipo. La plantilla de correo
  incluye el contacto oficial. Verificar los datos guardados en la instalación.
• Dashboard distingue ingresos de egresos y muestra utilidad sin datos cuando
  no hay ventas o faltan costos válidos. El asistente reconoce once temas.
  Tablas con búsqueda sin acentos y controles de teclado. Modales con gestión
  de foco y altura adaptable. La navegación visual sigue sin verificarse.
• Build y lint TypeScript correctos. 9 pruebas Node y 3 Python aprobadas.
  Integración con roles, flujo comercial y PDF aprobados. Swagger 105 rutas,
  134 operaciones y 43 esquemas. Revisar el desglose en RESULTADOS_DE_PRUEBAS.md.
• Docker y Kubernetes solo validados estáticamente. Git no reconoce el árbol.
  No se determinó si existen secretos históricos. Sin despliegue ni push.

## Inventario de archivos de esta continuación

- `backend/src/common/security.ts`
- `backend/src/modules/audit/audit.module.ts`
- `backend/src/modules/dashboard/assistant.ts`
- `backend/src/modules/dashboard/dashboard.service.ts`
- `backend/src/modules/quotations/quotations.module.ts`
- `backend/src/modules/reservations/reservations.module.ts`
- `backend/src/modules/settings/settings.module.ts`
- `frontend/src/components/auth/PermissionButton.tsx`
- `frontend/src/components/modals/Modal.tsx`
- `frontend/src/components/tables/DataTable.tsx`
- `frontend/src/context/AuthContext.tsx`
- `frontend/src/index.css`
- `frontend/src/layouts/PublicLayout.tsx`
- `frontend/src/pages/admin/Assistant.tsx`
- `frontend/src/pages/admin/Dashboard.tsx`
- `frontend/src/pages/admin/Finance.tsx`
- `frontend/src/pages/admin/Purchases.tsx`
- `frontend/src/pages/admin/Quotations.tsx`
- `frontend/src/pages/admin/Reservations.tsx`
- `frontend/src/pages/admin/Sales.tsx`
- `frontend/src/pages/auth/Login.tsx`
- `frontend/src/pages/public/Home.tsx`
- `frontend/src/pages/public/Static.tsx`
- `frontend/src/services/dashboard.service.ts`
- `frontend/src/services/quotations.service.ts`
- `frontend/src/services/settings.service.ts`
- `frontend/src/types/index.ts`
- `frontend/src/utils/company.ts`
- `backend/scripts/auth-postgres.js`
- `backend/scripts/backup-verified.js`
- `backend/scripts/initial-qa.js`
- `backend/scripts/private-config.js`
- `backend/scripts/roles-postgres.js`
- `backend/scripts/send-reset.py`
- `backend/scripts/standalone-pg.js`
- `backend/scripts/start-qa.js`
- `backend/scripts/trade-postgres.js`
- `deploy/kubernetes.yaml`
- `deploy/nginx.conf`
- También se actualizaron .gitignore, .dockerignore, backend/package.json, render.yaml, documentación y permisos locales de backend/.env. No se añadió ninguna migración.

## Referencia técnica y evidencias históricas

Las secciones 39 a 43 y los anexos D y E registran etapas previas. Prevalecen el estado vigente y los resultados enlazados. B significa backend/src y F significa frontend/src.


### 01. Presentación

```text
Aplicación web con catálogo para visitantes, cuenta de cliente y panel de gestión.
Se conservaron el diseño, la división en módulos y la persistencia del proyecto.
```

### 02. Objetivo general

```text
Centralizar la gestión comercial y administrativa de ViracochaTyres, desde la
recepción de mercadería hasta la venta, el cobro y el seguimiento posventa.
```

### 03. Objetivos específicos

```text
• Identificar cada llanta usada y conciliar existencias por depósito y ubicación.
• Distinguir mercadería solicitada, recibida, dañada, reservada y vendida.
• Seguir saldos de clientes y proveedores, anticipos, recibos, gastos y caja.
• Limitar las acciones por función, registrar cambios y ofrecer información de
  ventas e inventario mediante indicadores y reportes descargables.
```

### 04. Negocio

```text
Venta en Bolivia de llantas nuevas y usadas, aros, cámaras, ponchillos y accesorios
para transporte pesado. Los productos de cantidad comparten código y existencias.
Las usadas tienen identificación individual, trilla, estado, fotos y reparaciones.
Los importes se muestran en Bs. Los recibos son documentos comerciales internos.
Verificar los valores predeterminados de la empresa antes de emitir documentos.
```

### 05. Tecnologías

```text
React 18, TypeScript, Vite 5, Tailwind, React Router, Axios, Zod, Recharts,
jsPDF y AutoTable. NestJS 11 sobre Express, class-validator, Helmet, JWT,
Argon2id, Prisma 7.10.1 con adaptador pg y PostgreSQL. Python 3 con smtplib
para correo. Docker multietapa, Nginx y Kubernetes local con Kustomize.
```

### 06. Arquitectura

```text
El navegador llama a /api. El controlador valida permisos y DTO. El servicio
aplica reglas y usa PrismaService. Las operaciones compuestas usan run con
transacciones interactivas. Los mappers convierten decimales, fechas y relaciones
a los objetos que consume React. Un ejemplo es el alta de compra, recepción,
registro de lote y movimiento, actualización de stock y consulta en catálogo.
Los resúmenes y los reportes usan loadSnapshot, que reúne 17 colecciones con
consultas concurrentes. No es una lectura transaccional única. El catálogo
público consulta directamente dos conjuntos filtrados de productos y usadas.
```

### 07. Estructura

```text
frontend/src contiene pages, routes, layouts, components, context, hooks,
services, types y utils. frontend/public conserva recursos gráficos.
backend/src contiene main.ts, app.module.ts, health.ts, common, prisma, modules
y generated/prisma, regenerado por npm. backend/prisma agrupa modelo, migraciones
y seed histórico. backend/scripts contiene preparación, pruebas y correo.
scripts contiene respaldo, restauración y prueba de PDF. docs incluye API y
arquitectura. deploy contiene Nginx y manifiestos locales. La raíz contiene
Compose, Dockerfile, render.yaml y plantillas de entorno. No se ejecutaron
restauraciones, cargas comerciales, reinicios de esquema ni publicaciones.
```

### 08. Frontend

```text
main.tsx carga la empresa pública y monta BrowserRouter. AuthContext intenta
restaurar la sesión, UIContext gestiona mensajes y confirmaciones. api.ts usa
cookies, obtiene CSRF y coordina una renovación para solicitudes concurrentes.
useData lee servicios y escucha cambios de las mutaciones. CrudPage centraliza
formularios, tabla, desactivación y restauración. Las páginas específicas manejan
operaciones como recepción, cobros, revisión de devoluciones y cierre de caja.
```

### 09. Backend

```text
main.ts configura prefijo, CORS con credenciales, Helmet, cookies, límite de
cuerpo de 5 MB, validación con whitelist y transformación, filtro de excepciones
y Swagger. AppModule instala límites por IP, CSRF, JWT y permisos. Los controladores
públicos se marcan con Public. GET /api/health informa del proceso. GET
/api/health/ready consulta las columnas de recuperación y devuelve 503 si falla.
Al iniciar se sincronizan permisos y roles de sistema mediante ensureRbacSeeded.
```

### 10. Base de datos

```text
Compose usa PostgreSQL 16. Las pruebas SQL usaron PostgreSQL 18.7 monousuario.
Las migraciones son init, constraints, auth_rbac_audit y 20261215010000_recovery.
La última añade dos columnas opcionales a User, resetHash y resetExpires, e índice
único sobre resetHash. No reescribe cuentas. Se probó en un clúster temporal.
Falta comprobar el estado en la instalación comercial antes de decidir si procede aplicarla.
El modelo usa importes Decimal, fechas DateTime, claves únicas y restricciones
CHECK para existencias, importes, recepción de cantidades y estados permitidos.
```

### 11. Modelos Prisma

```text
Los 38 modelos se distribuyen por dominio.
• Parámetros y catálogo — Counter, Setting, Category, Brand, Product, UsedTire.
• Existencias — Warehouse, Sector, Location, StockLevel, Lot, InventoryMovement, Transfer.
• Personas y comunicación — Customer, Supplier, Inquiry.
• Abastecimiento — Purchase, PurchaseItem, PurchaseReception.
• Comercial — Sale, SaleItem, SaleReturn, Warranty, Reservation, Quotation, QuotationItem.
• Finanzas — Payment, Receipt, Expense, CashSession, CashMovement.
• Identidad — Role, Permission, RolePermission, User, UserRole, RefreshSession, AuditLog.
```

### 12. Relaciones

```text
Warehouse contiene sectores y Sector contiene ubicaciones. StockLevel asocia
producto y ubicación con disponible y reservado. Lot documenta entradas por lote.
Purchase se relaciona con proveedor, líneas y recepciones. Sale pertenece a
Customer y conserva líneas, pagos, devoluciones y garantías. Quotation conserva
sus detalles. Payment se conecta con recibo y movimiento de caja cuando aplica.
CashSession agrupa movimientos. User puede vincularse a un único Customer.
UserRole y RolePermission resuelven las relaciones muchos a muchos. Una cuenta
tiene sesiones y eventos de auditoría. Algunas referencias son identificadores
de texto controlados por servicios. El anexo C detalla las relaciones de Prisma.
```

### 13. Módulos del sistema

```text
Hay 19 directorios en backend/src/modules. Las operaciones relacionadas comparten
servicios. Por ejemplo, garantías y devoluciones pertenecen a sales, transferencias
a inventory y caja y gastos a finance.
```

### 14. Funcionamiento por módulo

```text
• public — catálogo de activos publicados, disponibilidad, detalle, información
  institucional y consultas. Se excluyen costos, proveedores y notas internas de usadas.
• client-portal — resumen, reservas, cotizaciones y compras por customerId de la
  sesión. Elimina el costo de las líneas de venta entregadas al cliente.
• products — categorías y marcas por nombre, código único, precios, fotos,
  publicación y stock mínimo. Las existencias se derivan de niveles por ubicación.
• used-tires — ficha de cada unidad, estado, ubicación y publicación. El catálogo
  admite disponibles y reservadas. Los cambios comerciales afectan a la unidad.
• warehouses — depósitos, sectores y ubicaciones jerárquicas. Un depósito puede
  desactivarse y reactivarse conservando su identificación.
• inventory — consulta saldos, movimientos y ajustes. Transferir registra origen,
  destino, artículo, cantidad y número de operación dentro de una transacción.
• contacts — maestros de clientes y proveedores con historial de ventas o compras
  y pagos. Relaciona clientes con devoluciones cuando corresponde.
• purchases — registra compras e importaciones y costos. La recepción puede ser
  parcial, separa daños y genera lotes o unidades. La anulación conserva el documento.
• quotations — prepara oferta y vencimiento sin reservar inventario. Solo se edita
  en estado pendiente. Se aprueba, anula, vence o convierte a venta. Las líneas
  del borrador se sustituyen al editar. No hay historial de versiones del borrador.
• reservations — compromete stock o una unidad y admite anticipo. Permite confirmar,
  cancelar o convertir. La liberación devuelve disponibilidad y puede generar reembolso.
• sales — valida disponibilidad y registra líneas, descuentos y pagos. Calcula
  saldos y garantías con fecha límite. La anulación revierte efectos según reglas.
  Una devolución referencia una línea, acumula cantidades devueltas y requiere
  revisión para reingreso o descarte. Se puede registrar reclamo de garantía.
• payments — registra cobros, pagos, anticipos o devoluciones según operación,
  calcula saldos y genera comprobantes. La interfaz permite imprimir y exportar.
• finance — apertura, movimientos manuales, egresos, gastos, cierre e historial.
  currentSession crea la primera caja abierta a cero si falta. Cerrar crea la
  sesión siguiente cerrada. Revertir un gasto conserva el registro desactivado.
• reports — filtra definiciones según permisos y genera columnas, filas y totales.
• dashboard — indicadores y series, avisos de stock o vencimiento y búsqueda
  según permisos. Las ventas netas descuentan devoluciones y excluyen anuladas.
• settings — datos institucionales, comunicación y condiciones comerciales.
• auth — registro de cliente, login, renovación, perfil, contraseña y sesiones.
• users — administración de cuentas, asignación de roles, permisos, desbloqueo,
  restablecimiento administrativo y revocación de sesiones.
• audit — registro y consulta de eventos con filtros y límite de resultados.
```

### 15. Menús y navegación

```text
El sitio ofrece /catalogo, /catalogo/:id, /categorias, /nosotros y /contacto.
Las cuentas usan /login, /registro, /recuperar y /mi-cuenta. /admin es el panel.
AdminLayout filtra enlaces por permisos y cierra el menú al cambiar de pantalla.
AppRoutes y RouteGuards revisan sesión, perfil y permisos. Los accesos denegados
usan /acceso-denegado o vista integrada. Un empleado con cambio obligatorio
se dirige a /admin/mi-perfil. Se cotejaron enlaces y permisos con las rutas.
```

### 16. CRUD

```text
makeCrud ejecuta GET, POST, PATCH, DELETE y POST a /:id/restore. Para productos
y contactos los botones de escritura dependen de products.write, customers.write
y suppliers.write. En el servidor también se comprueban permisos. Las operaciones
documentales usan transiciones propias, por ejemplo recibir y anular una compra.
```

### 17. Eliminación lógica

```text
active=false desactiva productos, usadas, almacenes, clientes, proveedores y
gastos. isActive controla usuarios. Mostrar inactivos incluye bajas en CrudPage.
GET /customers y /suppliers devuelven activos por defecto. El filtro active admite
true, false o all. React solicita all para gestión e históricos y oculta bajas
en las tablas de gestión hasta marcar Mostrar inactivos.
GET /products?active=false selecciona inactivos. La API pública excluye bajas.
No todos los recursos tienen restore, por ejemplo los gastos se revierten.
Los deleteMany encontrados reemplazan líneas de borradores o asociaciones de
roles y permisos. Las ventas y compras anuladas permanecen en el historial.
```

### 18. Validaciones

```text
Zod, campos HTML y validación de formularios complementan los DTO. Se comprueban
correo, teléfono, código, precio y costo, cantidades, rango de reportes, fecha
ISO estricta, vencimiento de cotizaciones y apertura de caja. Los teléfonos de
contacto admiten vacío cuando son opcionales. El registro requiere 7 a 15 dígitos.
Productos valida precios no negativos y precio sugerido al menos igual al costo.
Los códigos repetidos generan conflicto. Persisten entradas con tipos inline o
any que no producen DTO completos. Revisar especialmente consultas, acciones
administrativas y combinaciones de datos opcionales antes de certificar cobertura.
```

### 19. Autenticación

```text
El registro público crea Customer y User con CLIENTE. El acceso admite correo
o usuario. JWT dura 15 minutos e identifica usuario y sesión. RefreshSession
guarda hash del token aleatorio de renovación durante siete días. La rotación
revoca el anterior y detecta reutilización por familia. Logout revoca sesión y
limpia cookies. vt_access y vt_refresh son HttpOnly con SameSite=Lax. vt_csrf
se coteja con X-CSRF-Token en escrituras con cookies. Para clientes de API se
admite Bearer. La respuesta de login incluye accessToken. Evitar registrar cuerpos.
```

### 20. Roles y permisos

```text
SUPERADMIN conserva permisos completos. ADMIN gestiona operaciones y administración.
VENDEDOR atiende clientes y documentos comerciales. INVENTARIO cubre existencias
y compras. GERENTE supervisa, CONTADOR concilia y AUDITOR consulta la bitácora.
CAJERO gestiona pagos y caja. CLIENTE se limita al portal propio.
Son perfiles iniciales. La base define las asignaciones efectivas. AuthService
reconstruye roles y permisos por sesión. PermissionsGuard exige todos los códigos
requeridos. La edición de permisos del rol SUPERADMIN está restringida.
La auditoría no autenticó ni modificó al administrador existente.
```

### 21. CAPTCHA

```text
GET /api/auth/captcha devuelve id e imagen SVG en formato data URL con seis
dígitos dibujados por segmentos. POST /api/auth/login requiere captchaId y answer
además de identifier y password. El servidor consume el desafío al comprobarlo,
incluso si la respuesta falla. Caduca en 120 segundos. El formulario lo renueva.
Se guardan hasta 4096 desafíos por proceso. Mantener una réplica. Es un control
básico, sensible a reconocimiento automático y sin alternativa de audio. Para
escalar, usar almacenamiento de consumo atómico compartido o proveedor accesible.
```

### 22. Contraseñas

```text
PasswordStrength clasifica Débil, Intermedia o Fuerte según cinco comprobaciones.
La API exige entre 10 y 128 caracteres, mayúscula, minúscula, número y símbolo.
También rechaza claves frecuentes o con datos personales. Argon2id usa 65536 KiB,
tres iteraciones y paralelismo uno. La API verifica hashes y proyecta un perfil
sin passwordHash. Cambiar la contraseña requiere la actual y revoca sesiones.
```

### 23. Bloqueo

```text
Tres fallos de contraseña con desafío válido bloquean durante 15 minutos. Se
serializa el contador con SELECT FOR UPDATE y se reinicia al vencer o acertar.
La respuesta de acceso es genérica para usuario inexistente, inactivo, bloqueado
o contraseña incorrecta. El login admite diez solicitudes por minuto por IP.
El registro público todavía distingue alta válida y conflicto de registro.
Este límite debe considerarse si se exige ocultar la existencia de cuentas
también durante el alta. El bloqueo impide nuevos logins, no cierra sesiones previas.
```

### 24. Recuperación

```text
POST /auth/forgot-password comprueba primero configuración y columnas. Si faltan
devuelve 503 para cualquier cuenta. Con ambos requisitos acepta email y responde
202 sin confirmar entrega ni existencia. Límite de tres solicitudes por minuto.
La API genera 32 bytes aleatorios y guarda SHA-256 y vencimiento a 15 minutos.
El enlace usa APP_URL/recuperar#token. React retira el fragmento del historial
y envía token y password mediante POST /auth/reset-password. El consumo exige
hash vigente y cuenta activa en una actualización condicional. Se invalidan el
enlace y las sesiones en la misma transacción. Un nuevo enlace reemplaza al previo.
El proceso Python recibe JSON por entrada estándar, usa TLS con verificación de
certificado y envía únicamente el enlace. Puerto 465 usa TLS implícito y otros
puertos STARTTLS. Sin SMTP no hay entrega. Un fallo del proceso invalida el hash
correspondiente. El proceso asíncrono no tiene cola persistente. Ante fallos
temporales permite tres intentos con pausas de uno y dos segundos. Si se pierde
conexión durante la entrega evita duplicados. Registra RESET_MAIL_ACCEPTED o
RESET_MAIL_FAILED. La guía de instalación detalla configuración y diagnóstico.
```

### 25. Logs y auditoría

```text
AuditLog guarda fecha y hora createdAt, identidad si está disponible, módulo,
acción, resultado, IP, agente de usuario, entidad, resumen y metadatos filtrados.
Ejemplos son LOGIN_SUCCESS, LOGOUT, LOGIN_FAILED, LOGIN_LOCKED, LOGIN_BLOCKED,
CAPTCHA_FAILED, RESET_REQUEST, PASSWORD_RECOVERED, ACCESS_DENIED y acciones de
usuarios, productos, caja y documentos. GET /audit admite module, action, outcome,
userId, search, from, to y limit de hasta 500. audit.read es obligatorio.
La IP procede de Express. Activar TRUST_PROXY=1 solo con un proxy de confianza
que controle X-Forwarded-For. El registro de auditoría captura errores sin
interrumpir la operación. Vigilar fallos de escritura y definir retención.
```

### 26. PDF

```text
GET /reports devuelve definiciones autorizadas y GET /reports/:id obtiene datos.
Se admiten from, to, category, productId, customerId y supplierId según reporte.
Hay 17 opciones de inventario, nuevas, usadas, categoría, compras, importaciones,
ventas, ventas por período, clientes, proveedores, cuentas por cobrar y pagar,
movimientos, más vendidos, rentabilidad, gastos y caja. Reports.tsx llama a
exportReportPdf de utils/pdf.ts. jsPDF y AutoTable generan A4 con encabezado,
fecha, filtros, tabla, totales si corresponden y paginación. Se usa orientación
horizontal para más de seis columnas. La descarga ocurre en el cliente. También
hay exportación de cotización y recibo. La prueba local verificó un PDF de ventas.
```

### 27. Gráficos

```text
/dashboard/stats obtiene datos de PostgreSQL mediante loadSnapshot. dashboardStats
agrupa seis meses y calcula ventas, compras, gastos, resultado, categorías, ranking
y distribución de stock. Recharts ofrece barras, líneas, gráfico combinado y
circular. El resultado mensual ventas menos compras y gastos difiere de la utilidad
bruta estimada que descuenta costos de unidades vendidas. La prueba verificó la
serie numérica. Queda pendiente observar la representación en navegador.
```

### 28. Móvil

```text
AdminLayout cambia entre panel lateral fijo y menú deslizable. DataTable permite
desplazamiento horizontal. Modal limita altura con dvh y permite desplazamiento.
Se redujo el alto del selector de reportes en móvil. Los gráficos usan
ResponsiveContainer. Pendiente comprobar 360, 390, 768 y 1366 px con teclado,
tablas y modales. Se descartó añadir PWA por ahora. El stock y los cobros
necesitan confirmación en línea y no existe una política de sincronización.
```

### 29. Swagger

```text
http://localhost:3000/api/docs y /api/docs-json en desarrollo. En producción solo
se habilita si ENABLE_SWAGGER=true. DocumentBuilder registra Bearer y cookie.
El compilador Nest procesa DTO dentro de .module.ts. La generación comprobó
105 rutas distintas, 134 operaciones y 43 esquemas. El anexo B enumera verbos
y permisos. Hay respuestas comerciales y parámetros sin esquema detallado.
Se verificaron la generación y GET docs-json en memoria. Falta probar la interfaz en navegador.
```

### 30. GitHub

```text
La carpeta .git visible está vacía. git status, remote, branch y log no pudieron
identificar un repositorio. No hay evidencia local suficiente para confirmar
GitHub, ramas, historial ni archivos ya rastreados. No se reinicializó Git.
Se reforzaron .gitignore y .dockerignore. En el clon original revisar git status
--short, git remote, git branch -a y git log -5. Verificar que no se rastreen
.env, claves, respaldos ni .runtime-jwt-secret antes de publicar. No hubo push.
```

### 31. Despliegue

```text
No se verificó producción. render.yaml prepara un Web Service Docker de plan free.
La etapa combined sirve React mediante Express y usa /api en el mismo origen.
Después de autorizar publicación, preparar PostgreSQL dedicado, por ejemplo Neon
Free, con TLS y URL directa compatible con migraciones. Conectar el repositorio
al Blueprint de Render, configurar DATABASE_URL, APP_URL y CORS_ORIGINS con
el origen HTTPS definitivo sin barra final. El Blueprint genera JWT_ACCESS_SECRET.
Revisar respaldo y migraciones antes de arrancar. Comprobar /api/health/ready,
catálogo, login y correo. No hay enlace de producción confirmado.
Los planes gratuitos tienen cuotas y posibles arranques en frío. Render Free
bloquea SMTP en 25, 465 y 587. Para recuperación elegir un proveedor que ofrezca
STARTTLS en otro puerto permitido y verificar entrega, o usar otro alojamiento.
Fuentes consultadas el 15/12/2026
https://render.com/docs/free
https://neon.com/pricing
```

### 32. Docker

```text
El perfil por defecto conserva postgres y el volumen viracochatyres_pgdata.
El perfil app añade backend y frontend en la red predeterminada. La base se
expone en 127.0.0.1:5434 por defecto. El navegador usa http://localhost:8080.
Nginx reenvía /api al servicio backend y resuelve rutas React con index.html.
En .env de raíz definir POSTGRES_USER, POSTGRES_DB, POSTGRES_PASSWORD compatible
con URL, POSTGRES_PORT y JWT_ACCESS_SECRET aleatorio. Con volumen existente
mantener sus datos de conexión. Cambiar la variable no rota la clave del volumen.
Configurar SMTP si se requiere correo. COOKIE_SECURE=false solo para HTTP local.
  docker compose --profile app config -q
  docker compose --profile app up -d --build
  docker compose --profile app ps
  docker compose --profile app stop
Los healthchecks verifican pg_isready, readiness de API y página web. La API
ejecuta db:setup antes de arrancar. No incluye seed. Docker no permitió acceder
al daemon en esta sesión. No se construyeron imágenes ni se tocaron volúmenes.
```

### 33. Kubernetes local

```text
deploy/kubernetes.yaml contiene tres Deployments, tres Services internos, un
ConfigMap y un PVC de 2 GiB. Kustomize genera un Secret desde deploy/.env local
ignorado. Usar un perfil Minikube nuevo y confirmar el contexto antes de aplicar.
La instalación local es independiente de la base comercial. Requiere clase de
almacenamiento predeterminada y una réplica de API. Desde la raíz ejecutar
  minikube start -p vt-local
  docker build --target backend -t vt-api:local .
  minikube -p vt-local image load vt-api:local
  docker build --target frontend -t vt-web:local .
  minikube -p vt-local image load vt-web:local
  kubectl --context vt-local create namespace vt
Crear deploy/.env solo si no existe, con permisos privados, sin imprimir claves.
  (umask 077 && set -C && { echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)"; echo "JWT_ACCESS_SECRET=$(openssl rand -hex 48)"; } > deploy/.env)
Añadir las variables SMTP si se probará correo. Conservar el Secret para el PVC.
  kubectl --context vt-local -n vt apply -k deploy
  kubectl --context vt-local -n vt get pods,svc,pvc
  kubectl --context vt-local -n vt rollout status deployment/backend
  kubectl --context vt-local -n vt port-forward service/frontend 8080:80
Abrir http://localhost:8080. Si la API intenta conectarse antes de que la base
esté lista, el Deployment la reinicia. Revisar eventos de Pods y disponibilidad
del PVC. El Secret generado no debe guardarse en Git ni imprimirse en logs.
Se validaron YAML y referencias de servicios, probes, Secret y PVC. kubectl y un clúster no estaban disponibles.
```

### 34. Asistente comercial local

```text
Caja requiere finance.read y muestra ingresos, egresos y flujo sin apertura.
Las reservas próximas a vencer requieren reservations.read. Consulta de 1 a 30
días incluyendo hoy, siete por defecto. No incluye operaciones vencidas.
/admin/asistente abre una conversación de hasta diez intercambios en memoria.
Al salir se elimina el historial. Cada consulta es independiente. La aplicación
filtra sugerencias por perfil. POST /api/assistant/query valida question entre
3 y 240 caracteres y limita a 15 peticiones por minuto por IP. Requiere JWT,
dashboard.view y permisos por tema. En navegador también exige CSRF.
El intérprete normaliza acentos y reconoce intenciones españolas mediante reglas.
No utiliza un modelo generativo, servicios remotos ni claves. El texto selecciona
consultas Prisma de lectura predefinidas. Nunca se convierte en SQL. El resultado
incluye título, explicación y filas. Los rankings devuelven hasta diez filas.
• sales.read habilita ventas netas, tendencia frente a un período anterior de
  igual duración y productos más vendidos por unidades netas. Las ventas se
  atribuyen a su fecha, excluyendo anuladas y restando devoluciones.
• El conteo de llantas requiere también products.read. Cuenta usadas individuales
  y productos de categorías con la palabra llanta.
• inventory.read permite consultar existencias disponibles frente al mínimo
  de catálogo y unidades sugeridas de reposición. El análisis sin ventas exige
  además sales.read y considera antigüedad y stock actual. Por defecto usa 90 días.
• Clientes con más operaciones requieren customers.read y sales.read. Proveedores
  requieren suppliers.read y purchases.read. Cotizaciones requiere quotations.read.
La ventana comercial usa America/La_Paz. Se admiten hoy, ayer, mes actual,
mes anterior y últimos N días hasta 365. Para consultas generales se toma el
mes en curso. Algunas agrupaciones se realizan en memoria. Falta medir con
volúmenes grandes. No interpreta preguntas libres fuera de estos temas.
```

### 35. Endpoints principales

```text
Todas las operaciones llevan prefijo /api. El anexo B identifica las 134.
Un flujo típico usa GET /auth/captcha, POST /auth/login, GET /auth/me,
GET /products, GET /inventory/stock, GET /reports, GET /reports/ventas y
POST /auth/logout. Los roles administrativos acceden a /users, /roles,
 /permissions y /audit según permiso. Los errores usan 400 para validación,
401 para autenticación, 403 para permisos, 404 para ausencia, 409 para conflicto
y 429 para exceso de solicitudes.
```

### 36. Instalación

```text
Usar Node 22.12+ compatible con Prisma 7, npm, PostgreSQL y Python 3.10+ para
correo. Conservar archivos locales existentes. En instalaciones nuevas preparar
.env en la raíz y backend/.env desde sus ejemplos con variables coherentes.
En backend y frontend ejecutar npm ci por separado. El postinstall de backend
genera el cliente Prisma. Para una base nueva usar una contraseña aleatoria
compatible con URL. En una base existente revisar URL, copia de seguridad y
estado de migraciones antes de db:setup. La configuración de Prisma CLI usa
backend/.env. El arranque ya no ejecuta el seed. db:setup distingue historial
_sql_migrations de _prisma_migrations. Si ambos existen o falta el historial
de una base con productos se detiene para revisión manual. Evitar mezclar gestores.
Una instalación nueva requiere provisionar su primer administrador con el
procedimiento administrativo local. Omitirlo en la instalación existente.
```

### 37. Variables

```text
POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB y POSTGRES_PORT controlan Compose.
DATABASE_URL identifica PostgreSQL. DIRECT_URL opcional sirve a la CLI y db:setup para migraciones directas sobre la misma base. Dentro de Compose el host es postgres y el
puerto 5432. Desde el equipo local se usa el puerto publicado. PORT por defecto
3000. VITE_API_URL por defecto http://localhost:3000/api y en imágenes /api.
APP_URL es el origen de recuperación. CORS_ORIGINS admite orígenes separados
por comas. JWT_ACCESS_SECRET requiere al menos 32 caracteres en producción.
En desarrollo se genera .runtime-jwt-secret si falta. COOKIE_SECURE=true en
HTTPS. TRUST_PROXY=1 requiere proxy controlado. NODE_ENV=production modifica
cookies y Swagger. SERVE_WEB=true activa el frontend combinado. ENABLE_SWAGGER
controla documentación en producción. SMTP_HOST, SMTP_PORT, SMTP_USER,
SMTP_PASSWORD y SMTP_FROM configuran correo. No guardar secretos en VITE_*.
```

### 38. Comandos de ejecución

```text
Para la modalidad de desarrollo, preparar .env según la sección 37. Evitar
arrancar simultáneamente el perfil app y una segunda API sobre la misma base.
  docker compose up -d postgres
  cd backend
  npm ci
  npm run db:generate
  npm run db:setup
  npm run start:dev
Desde otra terminal en la raíz
  cd frontend
  npm ci
  npm run dev
Navegar a http://localhost:5173 y comprobar http://localhost:3000/api/health/ready.
db:setup aplica migraciones. Usarlo solo tras verificar el destino, el historial
y la copia de seguridad. Para diagnóstico de solo lectura en PostgreSQL usar
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = current_schema() AND table_name = 'User'
    AND column_name IN ('resetHash', 'resetExpires');
Se esperan dos resultados. Para la instalación ya configurada que solo necesite
arrancar, bastan start:dev y dev una vez que el esquema y el cliente estén al día.
```

### 39. Pruebas ejecutadas y reproducción del incidente de autenticación

```text
El 16/12 se retomó el árbol anterior y se revisaron fuentes, migraciones,
artefactos de compilación, pruebas y documentación. El informe previo terminaba
en la sección 37. La revisión se centró en los dos fallos reportados.
El filtro AllExceptionsFilter en backend/src/common/security.ts antes imprimía
solo el verbo y la ruta. No había un archivo de log de la ejecución reportada
con stack trace. El acceso de lectura a la base configurada falló con EPERM.
No se puede atribuir con certeza la causa al servidor original.

Se reprodujo una causa concreta en un clúster temporal inicializado con las
tres primeras migraciones y el cliente Prisma que incluye la cuarta. En ambos
casos se observó HTTP 500 antes del cambio. Traza reducida sin valores privados
  POST /api/auth/login   -> AuthService.login -> user.findFirst
  POST /api/auth/refresh -> AuthService.refresh -> refreshSession.findUnique
  Prisma P2022 -> PostgreSQL 42703 -> columna resetHash ausente en User
La primera consulta recuperaba todos los escalares. La segunda incluía el
usuario completo de una sesión vigente. La imagen CAPTCHA y el token usados
para la reproducción eran válidos. Con una solicitud sin token el resultado
esperado es 401. El fallo de columna requiere que se intente leer el usuario.

Se añadieron las pruebas ejecutables en backend/scripts/auth-postgres.js,
standalone-pg.js y qa-client.ts. Requieren Linux, initdb y postgres en PATH,
un usuario sin privilegios de root y las dependencias de ambos paquetes.
Desde backend con el proyecto compilado
  npm run lint
  npm run build
  npm test
  npm run test:auth:pg
  ./node_modules/.bin/prisma validate
Desde frontend se ejecutaron npm run lint y npm run build.
Desde la raíz se ejecutaron bash scripts/check-report.sh y validación de
Compose con y sin --profile app. También se comprobaron las referencias de
los manifiestos YAML. Ninguna prueba necesita la cuenta administrativa real.

Límites de la prueba de integración
El sistema deniega bind y las conexiones a los sockets del equipo. El test
monta AppModule de Nest con Express, el prefijo, validación, cookies, guards y
el filtro global. Las solicitudes usan IncomingMessage y ServerResponse en
memoria. Se compilan los servicios Axios reales de frontend y se sustituye su
transporte. Los valores del desafío se capturan únicamente en el proceso de
prueba. Se ejecutan Prisma Client y PrismaPg con un transporte de ensayo que
envía SQL a postgres --single en un directorio privado nuevo de /tmp. PostgreSQL
procesa consultas, cambios y transacciones. El puente usa entradas controladas
de prueba. No sirve para producción, concurrencia ni pruebas del protocolo TCP.
Se usó una cuenta temporal sin privilegios y luego se le asignó VENDEDOR en
ese clúster. La prueba comprueba el bloqueo mediante tres errores y simula
el transcurso de los 15 minutos venciendo la fecha solo en esa cuenta temporal.
La integración no usa SMTP externo, no arranca la base comercial ni lee cuentas
existentes. Las pruebas dejan artefactos temporales fuera del repositorio.
```

### 40. Resultados del 16/12/2026

```text
• Frontend y backend compilaron. npm run lint pasó en ambos con TypeScript,
  noUnusedLocals y noUnusedParameters. No se ejecutó ESLint. Vite avisó de un
  paquete principal de 1441,55 kB minificado. No hubo errores de compilación.
• Prisma validate pasó. Se aplicaron las migraciones SQL solo en clústeres
  propios de las pruebas. Las cuatro crearon 38 tablas de aplicación. Se verificó
  la transición desde las tres primeras a la cuarta conservando sesiones.
• npm test pasó 9/9 casos y la comprobación adicional de OpenAPI. GET
  /api/docs-json devolvió 200. Se comprobaron los cuatro campos obligatorios
  de LoginDto, respuestas 400/401, recuperación y filtro from de reportes.
• npm run test:auth:pg pasó con el módulo de la aplicación. La lectura explícita
  de resetHash antes de migrar confirmó P2022. En ese esquema /health/ready
  devolvió 503, login, refresh y me devolvieron 200. Después de la cuarta
  migración readiness devolvió 200. Axios envió los campos de login y la
  renovación con cookies y CSRF. Se contrastó el encabezado con la cookie.
• La renovación rotó el token. Reutilizar el anterior devolvió 401. Sin CSRF
  con sesión se obtuvo 403. Logout dio 200 y el perfil rechazó el acceso con
  401. Un token con tipo incorrecto dio 401. Se probaron tres fallos, rechazo
  durante el bloqueo y nuevo acceso tras vencerlo. CAPTCHA inválido dio 400 y
  superar el límite de solicitudes dio 429. La prueba unitaria comprobó consumo
  único y expiración del desafío por separado.
• Recuperación devolvió 202. Se interceptó la entrega al proceso SMTP, se
  verificaron hash y caducidad, y se usó el enlace de prueba. El primer cambio
  devolvió 200 y el segundo 400. Se comprobó que no quedaran sesiones activas de
  esa cuenta temporal y que la nueva contraseña permitiera iniciar sesión.
  Se ejecutó send-reset.py con smtplib sustituido, TLS implícito 465 y STARTTLS
  587. Se verificó destinatario, enlace y ausencia de la clave SMTP en el mensaje.
  Queda sin confirmar la entrega real. El registro rechazó clave débil con 400,
  creó perfil CLIENTE con 201 y guardó hash Argon2id. El cambio autenticado
  devolvió 200 y dejó sin acceso la sesión previa.
• GET customers fue denegado sin permisos. Como VENDEDOR se creó un cliente,
  se editó, desactivó, consultó su fila inactiva y restauró el mismo ID con los
  cambios conservados. Se comprobaron usuario, IP, agente y fecha en AuditLog
  para eventos de acceso, bloqueo, recuperación, reutilización de token y CRUD.
  Se comprobó que los secretos de ensayo no aparecieran en los eventos leídos.
• GET dashboard/stats entregó seis meses. GET reports y reports/ventas pasaron.
  Rango invertido devolvió 400 y rentabilidad sin permiso financiero 403.
  check-report.sh insertó datos de prueba en una transacción local y la revirtió.
  El reporte y la serie mensual calcularon Bs 140 netos y saldo de Bs 90 sobre
  una venta de 150 con devolución de 10 y pago de 50. Se generó PDF A4 de una
  página sin navegador. pdfinfo y pdftotext confirmaron la página, el número de
  venta y el cliente. No se verificó visualmente logo, descarga ni impresión.
• Compose config -q pasó en los dos perfiles. Docker info y compose ps recibieron
  permiso denegado en docker.sock. Se analizaron YAML, selectores, probes, PVC,
  nombre del generador de secretos y ruta de salud del Blueprint. Sin kubectl,
  Minikube ni despliegue real. No se autorizó publicación.
• Se cotejaron 19 enlaces con rutas y permisos de React. Firefox headless no
  arrancó para 390 × 844. Chrome tampoco produjo una comprobación visual útil.
  No se certifica visualización móvil ni interacción real con navegador.
```

### 41. Problemas corregidos

```text
Incidente de login y refresh
  1. Login y lectura del perfil piden campos concretos. Refresh y logout limitan
     la selección del usuario asociado. El guard JWT obtiene solo actividad y
     fecha de cambio de contraseña. El contador de fallos limita su lectura y
     actualización a campos anteriores a la migración.
  2. Prisma omite resetHash y resetExpires por defecto. El flujo de recuperación
     solicita explícitamente la expiración y valida el hash en la consulta. El
     inicio comprueba el esquema y avisa cuando faltan columnas. Readiness exige
     ambas. Mantener esta señal permite detectar una actualización incompleta.
  3. El filtro registra código técnico, código del adaptador y marcos de aplicación
     sanitizados. No registra el SQL, mensajes con argumentos, cookies ni cuerpos.
     P2021 y P2022 se comunican como indisponibilidad del servicio. La corrección
     del login se validó mediante 200 y acceso al perfil, además del manejo de error.
  4. El frontend comprueba los seis dígitos antes de enviar. Se validó con los
     servicios reales que identifier, password, captchaId y answer llegan a Nest.
     La renovación rechaza valores mal formados antes de calcular su hash.
  5. No se añadió otra migración en esta continuación. La migración incremental
     20261215010000_recovery sigue siendo necesaria para recuperación y escritura
     de cambios de clave. El arranque de desarrollo no la ejecuta en silencio.
Otros cambios acumulados
  CAPTCHA y recuperación antes ausentes, reducción de cinco a tres fallos,
  expiración, rotación, revocación, CSRF, auditoría, políticas de contraseña,
  validaciones comerciales, filtros de permisos, eliminación de consultas
  innecesarias del catálogo, menú de reportes por perfil y ajustes para móvil.
  Se desacopló el arranque de la carga de datos y se actualizaron README,
  Swagger, contenedores y comprobaciones. El anexo D identifica los archivos.
```

### 42. Pendientes y punto de reanudación

```text
1. Comprobar en la instalación que falló el estado de migración con la consulta
   de la sección 38 sin leer registros de usuarios. Si falta la cuarta migración,
   revisar copia de seguridad y gestor antes de aplicarla fuera de esta auditoría.
   Regenerar Prisma y reiniciar el proceso con los cambios. Si persiste el error,
   correlacionar la ruta, el código y los marcos locales sanitizados del filtro.
2. Repetir en un entorno de QA aislado con PostgreSQL por TCP, servidor HTTP y
   navegador. Probar cookies reales en HTTPS, concurrencia, permisos por cada
   rol, expiración por reloj y todos los formularios comerciales. Las pruebas
   monousuario no verifican carreras, CORS, red, proxy ni SameSite del navegador.
3. Verificar SMTP real con buzón autorizado y variables privadas. Evaluar
   alternativa accesible al CAPTCHA y almacenamiento compartido si se escala.
4. Recorrer menú, tablas, dashboard, diálogos y descargas en móvil y escritorio.
   Revisar la descarga de los restantes reportes, los comprobantes y paginación.
   Completar esquemas de respuestas y parámetros en Swagger donde aún se usa any.
5. Repetir el ciclo comercial ya probado en QA-PG con múltiples conexiones,
   unidades usadas, importaciones y escenarios de anticipos vencidos. El antiguo
   test:e2e requiere datos previos y modifica registros. No se ejecutó. No usarlo
   sobre la instalación comercial. El test:auth:pg es independiente y repetible.
6. Validar el repositorio Git real, probar construcción y arranque de contenedores,
   aplicar Kustomize en contexto de prueba y revisar persistencia y probes.
   La publicación externa sigue fuera del alcance autorizado.
```

### 43. Conclusión técnica

```text
La regresión de lectura de User se reprodujo y corrigió en el entorno de ensayo.
El cambio permite autenticar y rotar sesiones con el esquema previo y el nuevo.
La recuperación completa depende del esquema actualizado y del correo operativo.
Se mantienen abiertos los puntos que requieren la instalación original, un
navegador operativo, red o infraestructura. Las pruebas no tocaron el SUPERADMIN,
usuarios existentes, sesiones reales, volúmenes ni datos comerciales.
```

### ANEXO B. OPERACIONES DE LA API

```text
Método y ruta | permiso mínimo declarado o tipo de acceso | DTO si se referencia
Público indica exención de JWT. Siguen aplicándose límites, CSRF cuando corresponde
y validaciones de sesión propias de cada operación. Los reportes filtran permisos
adicionales. Inventario obtenido de OpenAPI y metadatos de los controladores.
POST    /api/assistant/query | dashboard.view y permisos por tema | QuestionDto
GET     /api/audit | audit.read
GET     /api/auth/captcha | público
POST    /api/auth/change-password | sesión | ChangePasswordDto
GET     /api/auth/csrf | público
POST    /api/auth/forgot-password | público | ForgotDto
POST    /api/auth/login | público | LoginDto
POST    /api/auth/logout | público
GET     /api/auth/me | sesión
PATCH   /api/auth/profile | sesión | UpdateProfileDto
POST    /api/auth/refresh | público
POST    /api/auth/register | público | RegisterClientDto
POST    /api/auth/reset-password | público | ResetDto
GET     /api/auth/sessions | sesión
POST    /api/auth/sessions/revoke-others | sesión
DELETE  /api/auth/sessions/{id} | sesión
GET     /api/brands | products.read
POST    /api/brands | products.write
GET     /api/cash | finance.read
POST    /api/cash/close | finance.write
POST    /api/cash/manual | finance.write | ManualDto
GET     /api/cash/movements | finance.read
POST    /api/cash/open | finance.write | CashOpenDto
GET     /api/categories | products.read
POST    /api/categories | products.write
GET     /api/client/quotations | client_portal.view
GET     /api/client/reservations | client_portal.view
GET     /api/client/sales | client_portal.view
GET     /api/client/summary | client_portal.view
GET     /api/customers | customers.read
POST    /api/customers | customers.write | CustomerDto
GET     /api/customers/{id} | customers.read
PATCH   /api/customers/{id} | customers.write | UpdateCustomerDto
DELETE  /api/customers/{id} | customers.write
GET     /api/customers/{id}/history | customers.read
POST    /api/customers/{id}/restore | customers.write
GET     /api/dashboard/notifications | dashboard.view
GET     /api/dashboard/stats | dashboard.view
GET     /api/expenses | finance.read
POST    /api/expenses | finance.write | ExpenseDto
DELETE  /api/expenses/{id} | finance.write
GET     /api/health | público
GET     /api/health/ready | público
GET     /api/inquiries | inquiries.read
PATCH   /api/inquiries/{id}/attend | inquiries.write
POST    /api/inventory/adjust | inventory.adjust | AdjustDto
GET     /api/inventory/movements | inventory.read
GET     /api/inventory/stock | inventory.read
GET     /api/inventory/summary | inventory.read
GET     /api/locations | warehouses.read
PATCH   /api/locations/{id} | warehouses.write | LocationDto
GET     /api/payments | payments.read
POST    /api/payments | payments.write | PaymentDto
GET     /api/permissions | users.read
GET     /api/products | products.read
POST    /api/products | products.write | ProductDto
GET     /api/products/{id} | products.read
PATCH   /api/products/{id} | products.write | UpdateProductDto
DELETE  /api/products/{id} | products.write
POST    /api/products/{id}/restore | products.write
GET     /api/public/catalog | público
GET     /api/public/catalog/{id} | público
GET     /api/public/company | público
POST    /api/public/inquiries | público | InquiryDto
GET     /api/purchases | purchases.read
POST    /api/purchases | purchases.write | PurchaseDto
GET     /api/purchases/{id} | purchases.read
POST    /api/purchases/{id}/annul | purchases.write
POST    /api/purchases/{id}/receive | purchases.write | ReceiveDto
GET     /api/quotations | quotations.read
POST    /api/quotations | quotations.write | QuotationDto
GET     /api/quotations/conditions | quotations.read
GET     /api/quotations/{id} | quotations.read
PATCH   /api/quotations/{id} | quotations.write | QuotationDto
POST    /api/quotations/{id}/annul | quotations.write
POST    /api/quotations/{id}/approve | quotations.write
POST    /api/quotations/{id}/convert | quotations.write y sales.write | ConvertDto
GET     /api/receipts | payments.read
GET     /api/receipts/{id} | payments.read
GET     /api/reports | reports.view
GET     /api/reports/{id} | reports.view
GET     /api/reservations | reservations.read
POST    /api/reservations | reservations.write | ReservationDto
GET     /api/reservations/{id} | reservations.read
POST    /api/reservations/{id}/cancel | reservations.write
POST    /api/reservations/{id}/confirm | reservations.write
POST    /api/reservations/{id}/convert | reservations.write y sales.write
GET     /api/roles | users.read
PUT     /api/roles/{id}/permissions | roles.manage | UpdateRolePermissionsDto
GET     /api/sales | sales.read
POST    /api/sales | sales.write | SaleDto
GET     /api/sales/returns | sales.read
POST    /api/sales/returns | sales.write | ReturnDto
POST    /api/sales/returns/{id}/review | sales.write | ReviewDto
GET     /api/sales/warranties | sales.read
POST    /api/sales/warranties/{id}/claim | sales.write
GET     /api/sales/{id} | sales.read
POST    /api/sales/{id}/annul | sales.write | AnnulDto
GET     /api/search | dashboard.view
PATCH   /api/sectors/{id} | warehouses.write | SectorDto
POST    /api/sectors/{id}/locations | warehouses.write | LocationDto
GET     /api/settings | settings.read
PUT     /api/settings | settings.write | SettingsDto
GET     /api/suppliers | suppliers.read
POST    /api/suppliers | suppliers.write | SupplierDto
GET     /api/suppliers/{id} | suppliers.read
PATCH   /api/suppliers/{id} | suppliers.write | UpdateSupplierDto
DELETE  /api/suppliers/{id} | suppliers.write
GET     /api/suppliers/{id}/history | suppliers.read
POST    /api/suppliers/{id}/restore | suppliers.write
GET     /api/transfers | inventory.read
POST    /api/transfers | inventory.transfer | TransferDto
GET     /api/used-tires | used_tires.read
POST    /api/used-tires | used_tires.write | UsedTireDto
GET     /api/used-tires/{id} | used_tires.read
PATCH   /api/used-tires/{id} | used_tires.write | UpdateUsedTireDto
DELETE  /api/used-tires/{id} | used_tires.write
POST    /api/used-tires/{id}/restore | used_tires.write
PATCH   /api/used-tires/{id}/status | used_tires.write
GET     /api/users | users.read
POST    /api/users | users.write | CreateUserDto
GET     /api/users/{id} | users.read
PATCH   /api/users/{id} | users.write | UpdateUserDto
POST    /api/users/{id}/reset-password | users.write | ResetPasswordDto
POST    /api/users/{id}/revoke-sessions | users.write
GET     /api/users/{id}/sessions | users.read
POST    /api/users/{id}/unlock | users.write
GET     /api/warehouses | warehouses.read
POST    /api/warehouses | warehouses.write | WarehouseDto
GET     /api/warehouses/{id} | warehouses.read
PATCH   /api/warehouses/{id} | warehouses.write | WarehouseDto
DELETE  /api/warehouses/{id} | warehouses.write
POST    /api/warehouses/{id}/restore | warehouses.write
POST    /api/warehouses/{id}/sectors | warehouses.write | SectorDto
```

### ANEXO C. MODELOS Y RELACIONES DECLARADAS EN SCHEMA.PRISMA

```text
Cada línea indica el campo y el modelo destino. [] indica colección y ? opcional.
Se omiten campos escalares y referencias que solo se guardan como identificadores.
Counter | Sin campo relacional explícito
Setting | Sin campo relacional explícito
Category | products → Product[]
Brand | products → Product[]
Warehouse | sectors → Sector[], stock → StockLevel[], usedTires → UsedTire[]
Sector | warehouse → Warehouse, locations → Location[]
Location | sector → Sector, stock → StockLevel[], usedTires → UsedTire[]
Product | category → Category, brand → Brand, supplier → Supplier?, stock → StockLevel[], lots → Lot[]
StockLevel | product → Product, warehouse → Warehouse, location → Location
Lot | product → Product, purchase → Purchase?
UsedTire | supplier → Supplier?, purchase → Purchase?, warehouse → Warehouse, location → Location
Customer | sales → Sale[], reservations → Reservation[], quotations → Quotation[], user → User?
Supplier | purchases → Purchase[], products → Product[], usedTires → UsedTire[]
Purchase | supplier → Supplier, items → PurchaseItem[], receptions → PurchaseReception[], payments → Payment[], lots → Lot[], usedTires → UsedTire[]
PurchaseItem | purchase → Purchase
PurchaseReception | purchase → Purchase
Sale | customer → Customer, items → SaleItem[], payments → Payment[], returns → SaleReturn[], warranties → Warranty[]
SaleItem | sale → Sale, returns → SaleReturn[]
Payment | sale → Sale?, purchase → Purchase?, receipt → Receipt?, cashMovement → CashMovement?
Receipt | payment → Payment
SaleReturn | sale → Sale, saleItem → SaleItem
Warranty | sale → Sale
Reservation | customer → Customer
Expense | cash → CashMovement?
CashSession | movements → CashMovement[]
CashMovement | session → CashSession, payment → Payment?, expense → Expense?
InventoryMovement | Sin campo relacional explícito
Transfer | Sin campo relacional explícito
Quotation | customer → Customer?, items → QuotationItem[]
QuotationItem | quotation → Quotation
Inquiry | Sin campo relacional explícito
Role | users → UserRole[], permissions → RolePermission[]
Permission | roles → RolePermission[]
RolePermission | role → Role, permission → Permission
User | customer → Customer?, roles → UserRole[], sessions → RefreshSession[], auditLogs → AuditLog[]
UserRole | user → User, role → Role
RefreshSession | user → User
AuditLog | user → User?
```

### ANEXO D. ARCHIVOS DE TRABAJO ACUMULADOS

```text
Inventario de fuentes y configuración de ambas etapas. Excluye dist, dependencias
y cliente generado. Se usó el registro de cambios de trabajo y fechas de archivos.
La vista de .git no permitió obtener un diff ni verificar el índice.

Creados (18)
.dockerignore
AUDITORIA_COMPLETA_VIRACOCHATYRES.txt
Dockerfile
backend/prisma/migrations/20261215010000_recovery/migration.sql
backend/scripts/audit.test.js
backend/scripts/auth-postgres.js
backend/scripts/openapi-test.js
backend/scripts/qa-client.ts
backend/scripts/send-reset.py
backend/scripts/standalone-pg.js
backend/src/health.ts
backend/src/modules/auth/captcha.ts
deploy/kubernetes.yaml
deploy/kustomization.yaml
deploy/nginx.conf
frontend/src/pages/auth/Recover.tsx
render.yaml
scripts/check-report.sh

Modificados (51)
.env.example
.gitignore
README.md
backend/.env.example
backend/nest-cli.json
backend/package.json
backend/prisma/schema.prisma
backend/scripts/apply-sql-migrations.js
backend/scripts/e2e-test.ts
backend/scripts/setup-db.js
backend/src/app.module.ts
backend/src/common/calc.ts
backend/src/common/security.ts
backend/src/common/util.ts
backend/src/main.ts
backend/src/modules/audit/audit.module.ts
backend/src/modules/auth/auth.guards.ts
backend/src/modules/auth/auth.module.ts
backend/src/modules/auth/auth.service.ts
backend/src/modules/contacts/contacts.module.ts
backend/src/modules/dashboard/dashboard.service.ts
backend/src/modules/finance/finance.module.ts
backend/src/modules/products/products.module.ts
backend/src/modules/public/catalog.service.ts
backend/src/modules/public/public.module.ts
backend/src/modules/quotations/quotations.module.ts
backend/src/modules/reports/reports.module.ts
backend/src/modules/settings/settings.module.ts
backend/src/modules/users/users.module.ts
backend/src/prisma/prisma.service.ts
docker-compose.yml
docs/API.md
docs/ARQUITECTURA.md
frontend/package.json
frontend/src/components/auth/PasswordStrength.tsx
frontend/src/components/auth/RouteGuards.tsx
frontend/src/components/common/CrudPage.tsx
frontend/src/components/modals/Modal.tsx
frontend/src/context/AuthContext.tsx
frontend/src/pages/admin/Contacts.tsx
frontend/src/pages/admin/Products.tsx
frontend/src/pages/admin/Purchases.tsx
frontend/src/pages/admin/Reports.tsx
frontend/src/pages/admin/Settings.tsx
frontend/src/pages/admin/Users.tsx
frontend/src/pages/auth/Login.tsx
frontend/src/pages/auth/Register.tsx
frontend/src/routes/AppRoutes.tsx
frontend/src/services/api.ts
frontend/src/services/auth.service.ts
frontend/src/services/reports.service.ts

Continuación del 16/12. Se añadieron auth-postgres.js, standalone-pg.js y
qa-client.ts en backend/scripts. Se editaron los archivos de autenticación,
PrismaService, health.ts, seguridad, pruebas, backend/package.json, Login.tsx,
README, docs/API.md y este TXT. Se conservó la migración de la primera etapa.

CONTINUACIÓN ANTERIOR • Registro de trabajo del 16/12
Correo. No se detectaron APP_URL ni las cinco variables SMTP. npm run smtp:check
indicó que faltan. Se añadió validación de configuración y esquema previa al 202,
plantilla HTML y texto, diagnóstico de errores y reintentos. Compilación backend,
9 pruebas y flujo de integración temporal con entrega interceptada pasaron.
No se envió correo exterior ni se confirmó recepción. La interfaz ya no promete entrega.
```

### ANEXO E. REGISTRO HISTÓRICO DEL CIERRE DE LA CONTINUACIÓN DEL 16/12/2026

```text
Este anexo actualiza la evidencia histórica de las secciones 39 a 43 y del
anexo D. La matriz vigente está en el anexo A. No se ejecutó ninguna migración
sobre la instalación del negocio. La consulta de estado no pudo conectarse por
restricciones del entorno. Se conserva la migración incremental existente.
La ausencia local de APP_URL y las variables de transporte impide enviar correo
en esta configuración. No hay registro del proveedor ni acceso al servidor del
usuario que permita atribuir a una única causa el incidente en otra instalación.

E1. Pruebas repetidas y ampliadas
• Dependencias instaladas. npm ls --depth=0 y simulación de npm ci sin scripts
  con --dry-run --offline en ambos paquetes. No se reinstaló desde Internet.
• npm run lint y npm run build pasaron en ambos paquetes. El lint comprueba
  TypeScript. Vite advierte del tamaño del paquete principal. Prisma validate OK.
• npm test en backend. Pasaron 9 casos Node, generación OpenAPI con 104 rutas,
  133 operaciones y 43 esquemas, y tres casos Python de MIME, conexión sin envío,
  reintento y fallos con SMTP sustituido. El rechazo invalida el hash generado.
  Cuatro solicitudes de login simultáneas con exclusión simulada en memoria
  mantuvieron el contador en tres y el bloqueo en 15 minutos. No demuestra
  contención real entre conexiones a PostgreSQL. SESSION_EXPIRED registra una
  renovación de sesión vencida observada. La expiración pasiva y el cierre de
  una pestaña no generan LOGOUT. La prueba comprobó esta separación al renovar.
• npm run test:auth:pg pasó con Nest inicializado y PostgreSQL monousuario.
  El método y los límites se describen en la sección 39. Login, renovación,
  rotación, reutilización, CAPTCHA, bloqueo y CSRF pasaron. Sin SMTP se obtuvo
  503 tanto para email conocido como desconocido. Con transporte interceptado,
  202, RESET_MAIL_ACCEPTED, cambio 200 y segundo uso 400. Se comprobó revocación,
  registro de cliente, cambio de clave, rol, auditoría y exclusión de secretos.
  El listado sin filtro omitió la baja, active=false y all conservaron el cliente,
  filtro inválido dio 400 y restaurar conservó ID y datos.
• En el mismo clúster se añadió ADMIN a una cuenta temporal después de probar
  VENDEDOR. Se consultaron usuarios y roles, se crearon proveedor, dos depósitos,
  producto y compra. Once unidades pedidas dieron diez disponibles y una dañada.
  Se rechazaron gastos extra negativos, líneas repetidas y exceso de recepción.
  Trasladar dos unidades mantuvo el total. Se rechazó vender más del disponible.
  Venta de dos, dos recibos, rechazo de sobrepago, reclamo de garantía único y
  devolución de una sin reingreso hasta revisión. Se rechazó una segunda revisión.
  Reserva de dos con anticipo aplicado una sola vez, confirmación y conversión.
  Una reserva vencida no se confirmó ni convirtió y liberó sus unidades al listar.
  La cotización no alteró stock antes de convertirse. Segunda conversión dio 409.
  Quedaron cinco unidades. La caja pasó de Bs 120 a 100 y volvió a 120 al revertir
  un gasto. Se comprobó rollback de un gasto con caja cerrada.
• Los 17 reportes devolvieron filas o colecciones vacías. El reporte de ventas,
  dashboard y asistente coincidieron en Bs 500 netos antes de la venta adicional.
  El asistente calculó cinco llantas y recomendó reponer tres unidades hasta el
  mínimo de ocho. Se verificaron los nueve temas, denegación a VENDEDOR para
  proveedores, a CLIENTE para ventas y rechazo de una solicitud de eliminación.
  La prueba independiente bash scripts/check-report.sh comprobó Bs 140 netos,
  Bs 90 de saldo y la serie mensual. Generó un PDF de una página con venta y
  cliente comprobados mediante extracción de texto. Falta evaluación visual.
• Se detectó que la devolución omitía el descuento general. Ahora se prorratea
  según el importe de cada línea y se usan diferencias acumuladas redondeadas.
  Dos devoluciones parciales de una venta de Bs 200 con descuento de Bs 15,01
  sumaron Bs 184,99. Se limita el total por el saldo neto. No se alteró el pasado.
• Se reforzaron las transiciones de garantías, reservas, revisión de devoluciones,
  cotizaciones y reverso de gastos. Caja usa bloqueo transaccional compartido
  por sus operaciones. Se validan ubicaciones y depósitos, cantidad de usadas
  y descuentos. Quedan pruebas específicas de gastos simultáneos, descuentos
  sobre varias líneas, vencimientos concurrentes, crédito y cierres de caja.

E2. Entorno y despliegue
• Vite rechazado por listen EPERM en 127.0.0.1:5173. Nest se inicializó en el
  ensayo aislado. No se comprobó un servidor HTTP por TCP, móvil, navegador,
  cuentas externas ni URL pública. No se inició la API contra datos reales.
• docker compose config -q y docker compose --profile app config -q pasaron.
  docker compose --profile app ps recibió denegación de acceso al daemon.
  Sin construcción ni comunicación real entre contenedores. kubectl y Minikube
  no disponibles. Se analizaron YAML y se cotejaron tres Deployments, selectores
  de Services, probes, recursos, PVC y generador de Secret. Sin aplicación al clúster.
• git status no reconoció el árbol de trabajo. Se ensayó .gitignore en un
  repositorio desechable con ejemplos de .env, respaldos y migraciones.
  Sin cambios de historial, commits ni push. Se validó el YAML de Render y se
  generaron dos reglas de Vercel en un directorio temporal de prueba. El destino
  real falta. GUIA_INSTALACION_Y_EJECUCION.txt detalla Neon, Render, Vercel y SMTP.

E3. Inventario de cambios de esta etapa, adicional al anexo D
Nuevos
  backend/src/modules/auth/mail.ts
  backend/src/modules/dashboard/assistant.ts
  backend/scripts/smtp-check.ts, test-mail.py y trade-postgres.js
  frontend/src/pages/admin/Assistant.tsx
  frontend/scripts/configure-vercel.mjs
  GUIA_INSTALACION_Y_EJECUCION.txt y PENDIENTES_CONTINUACION_CODEX.txt
Modificados
  .gitignore, .dockerignore, README.md, docs/API.md, deploy/kubernetes.yaml
  backend/.env.example, package.json y prisma.config.ts
  backend/scripts/send-reset.py, setup-db.js, audit.test.js, openapi-test.js,
  auth-postgres.js y standalone-pg.js
  backend/src/common/stock.ts y backend/src/modules/auth/auth.service.ts
  Archivos *.module.ts en auth, contacts, dashboard, finance, purchases,
  quotations, reservations y sales de backend/src/modules
  frontend/package.json, frontend/src/index.css, layouts/AdminLayout.tsx,
  routes/AppRoutes.tsx, pages/auth/Recover.tsx, pages/admin/Sales.tsx,
  services/customers.service.ts y services/suppliers.service.ts en frontend/src
  AUDITORIA_COMPLETA_VIRACOCHATYRES.txt
Sin nuevas migraciones ni escrituras en datos comerciales.
```
