# ViracochaTyres — Sistema full stack

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

**ViracochaTyres** es una empresa boliviana de comercialización de llantas nuevas y usadas, aros, cámaras, ponchillos y accesorios para transporte pesado. Este proyecto contiene su sistema web en validación.

- **Sitio público**: catálogo con fotografías, precios, disponibilidad real y formulario de consultas.
- **Panel administrativo**: dashboard, productos, llantas usadas (unidad física con código `VT-LLU-xxxxx`), inventario por **depósito / sector / ubicación**, transferencias, compras e importaciones, **cotizaciones**, ventas, reservas, pagos con **recibos**, devoluciones y garantías, caja, gastos, clientes, proveedores y 17 reportes en PDF.
- **API REST** (NestJS + Prisma) sobre **PostgreSQL** con Swagger.

## Objetivo

Gestionar compras, existencias, ventas y caja de ViracochaTyres con trazabilidad por ubicación, acceso por permisos y reportes comerciales. Consulte [la auditoría y la matriz de requisitos](AUDITORIA_FINAL_VIRACOCHATYRES.md) antes de desplegar.

## Estado de entrega

[Plan](PENDIENTES_REALES.md) · [Pruebas](RESULTADOS_PRUEBAS.md) · [Matriz académica](MATRIZ_CUMPLIMIENTO_20_REQUISITOS.md) · [Respaldos](PLAN_BACKUP_RESTORE.md) · [Despliegue](GUIA_DESPLIEGUE_PRODUCCION.md) · [Paneles](GUIA_NEON_RENDER_VERCEL_BREVO.md)

Las pruebas aisladas se ejecutan con PostgreSQL temporal. SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción. No hay direcciones públicas verificadas.

## Desarrollo

Use Node 22.12 o posterior compatible con Prisma 7, npm y PostgreSQL. La recuperación por SMTP usa Python 3.10+ con TLS. Use los archivos `.env.example` como referencia. Conserve la configuración existente y verifique el destino de DATABASE_URL en backend/.env. El puerto local de Compose es 5434. Para una instalación nueva elija una contraseña de base propia y configure el mismo valor en la URL.

Desde la raíz, si utiliza PostgreSQL de Compose, ejecute `docker compose up -d postgres`. En otra terminal ejecute el backend.

```bash
cd backend
npm ci
npm run db:setup
npm run start:dev
```

Revise migraciones y respaldo antes de aplicar cambios a una base existente. El comando db:setup identifica el historial de migraciones y omite datos de demostración. Si existe historial mixto, revise el estado antes de continuar. El arranque sincroniza las definiciones RBAC. Conserve el administrador existente.

En otra terminal desde la raíz ejecute el frontend.

```bash
cd frontend
npm ci
npm run dev
```

Abra http://localhost:5173 y http://localhost:3000/api/docs. Use APP_URL y CORS_ORIGINS con el origen exacto de la web. Para correo configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD y SMTP_FROM en el entorno de la API.

## QA

En backend ejecute `npm run lint && npm run build && npm test`. En frontend ejecute `npm run lint && npm run build`. El lint usa los controles de TypeScript. Desde la raíz, `bash scripts/check-report.sh` requiere las herramientas de PostgreSQL, Bash, pdfinfo y pdftotext. Crea su propio clúster temporal. La prueba comercial histórica test:e2e escribe datos y requiere una instalación de pruebas independiente.

## Contenedores

Desde la raíz, `python3 scripts/docker-check.py` ejecuta la prueba aislada con PostgreSQL propio. Para la ejecución habitual siga la [guía de Docker y Kubernetes](GUIA_DOCKER_KUBERNETES.md). La API arranca sin aplicar migraciones. En bases nuevas hay un paso explícito de preparación.

## Operaciones comerciales

- **Inventario**: cada producto tiene existencias por *ubicación* (depósito → sector → ubicación). Las llantas usadas son unidades individuales ubicadas físicamente. Toda entrada/salida/transferencia genera un movimiento de inventario.
- **Compras**: el stock **solo aumenta al recibir** la mercadería (recepción total o parcial; las unidades dañadas no ingresan). Las llantas usadas se registran una a una y reciben su código; los productos nuevos generan lotes. En importaciones el costo de los gastos adicionales se reparte proporcionalmente.
- **Ventas**: validan stock y disponibilidad dentro de una transacción de PostgreSQL; una llanta usada no puede venderse dos veces ni estando reservada. El precio negociado puede diferir del sugerido (alerta bajo costo).
- **Cotizaciones**: documento comercial (COT-000001…) que no mueve inventario. Se aprueba y luego se convierte en venta **una sola vez**.
- **Pagos y recibos**: cada cobro/pago/anticipo/reembolso genera un recibo (REC-000001…) con saldo anterior y restante, y un único movimiento de caja.
- **Devoluciones**: ligadas a la venta original; la mercadería no vuelve al inventario hasta su **revisión** (reingresar o descartar).
- **Eliminación lógica**: productos, clientes, proveedores, depósitos y gastos se desactivan (no se borran). Las operaciones confirmadas se anulan dejando historial.
- **Restricciones en la base**: `CHECK` para impedir stock negativo, pagos ≤ 0, estados inválidos, etc.


## Verificación de autenticación

Si login y refresh muestran errores de columnas ausentes, compruebe el estado de la instalación con GET /api/health/ready. El backend avisa al iniciar si faltan los campos de 20261215010000_recovery. Las consultas de sesión se mantienen compatibles con el esquema previo. La recuperación y el cambio de contraseña necesitan el esquema actualizado. Revise el destino, el respaldo y el historial antes de aplicar migraciones.

Tras instalar las dependencias de ambas carpetas, use desde backend en Linux con PostgreSQL disponible en PATH y usuario sin privilegios de root

```bash
npm run db:generate
npm run build
npm test
npm run test:auth:pg
```

La última prueba usa un clúster temporal en /tmp, solicitudes en memoria y el transporte de PostgreSQL monousuario. Verifica el frontend Axios, Nest, cookies, JWT, permisos, recuperación con entrega interceptada y CRUD de clientes. No requiere credenciales de la instalación.

## Estado actual y pruebas aisladas

Consulte [la auditoría vigente](AUDITORIA_FINAL_VIRACOCHATYRES.md), [los resultados](RESULTADOS_PRUEBAS.md) y [la guía de administración](GUIA_ADMINISTRADOR.md). Los usuarios de QA solo pertenecen al clúster temporal. El respaldo y la restauración local fueron verificados. Consulte el [plan de Neon](PLAN_MIGRACION_NEON.md). La guía de [instalación](GUIA_INSTALACION_Y_EJECUCION.md) distingue el arranque normal de las opciones locales de QA y Brevo.

## Recuperación y consultas comerciales

Consulte [la guía de instalación](GUIA_INSTALACION_Y_EJECUCION.md) para configurar el correo, comprobar TLS con `npm run smtp:check` desde backend y preparar el despliegue. El asistente de `/admin/asistente` interpreta preguntas en español mediante reglas locales y consulta PostgreSQL con permisos. La prueba `npm run test:auth:pg` cubre también el ciclo comercial y las consultas del asistente en una base temporal. La [auditoría](AUDITORIA_FINAL_VIRACOCHATYRES.md) distingue comprobaciones locales y pendientes externos.
