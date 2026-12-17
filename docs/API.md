# API REST (prefijo `/api`) — Swagger interactivo en `/api/docs`

| Recurso | Endpoints principales |
|---|---|
| Productos | `GET/POST /products`, `GET/PATCH/DELETE /products/:id`, `POST /products/:id/restore`, `GET/POST /categories`, `/brands` |
| Llantas usadas | `GET/POST /used-tires`, `PATCH /used-tires/:id`, `PATCH /used-tires/:id/status`, `DELETE` (lógico) |
| Depósitos | `GET/POST /warehouses`, `PATCH/DELETE /warehouses/:id`, `POST /warehouses/:id/sectors`, `PATCH /sectors/:id`, `POST /sectors/:id/locations`, `PATCH /locations/:id`, `GET /locations` |
| Inventario | `GET /inventory/stock?warehouseId&sectorId&locationId`, `GET /inventory/summary`, `GET /inventory/movements`, `POST /inventory/adjust` |
| Transferencias | `GET/POST /transfers` |
| Compras | `GET/POST /purchases`, `POST /purchases/:id/receive`, `POST /purchases/:id/annul` |
| Ventas | `GET/POST /sales`, `POST /sales/:id/annul`, `GET/POST /sales/returns`, `POST /sales/returns/:id/review`, `GET /sales/warranties`, `POST /sales/warranties/:id/claim` |
| Cotizaciones | `GET/POST /quotations`, `PATCH /quotations/:id`, `POST /quotations/:id/approve`, `/annul`, `/convert` |
| Reservas | `GET/POST /reservations`, `POST /reservations/:id/confirm`, `/cancel`, `/convert` |
| Pagos y recibos | `GET/POST /payments`, `GET /receipts`, `GET /receipts/:id` |
| Finanzas | `GET/POST /expenses`, `DELETE /expenses/:id`, `GET /cash`, `GET /cash/movements`, `POST /cash/open`, `/cash/close`, `/cash/manual` |
| Clientes / proveedores | `GET/POST /customers`, `/suppliers`, `PATCH/DELETE :id`, `GET :id/history` |
| Reportes | `GET /reports`, `GET /reports/:id?from&to&category&productId&customerId&supplierId` |
| Dashboard | `GET /dashboard/stats`, `/dashboard/notifications`, `GET /search?q=` |
| Público | `GET /public/catalog`, `GET /public/catalog/:id`, `POST /public/inquiries`, `GET /public/company` |
| Consultas / configuración | `GET /inquiries`, `PATCH /inquiries/:id/attend`, `GET/PUT /settings` |

Errores: `400` validación o regla de negocio, `404` no encontrado, `409` conflicto (código duplicado, cotización ya convertida). El cuerpo trae `message` en español.

## Sesiones y administración

Obtenga un desafío con GET /auth/captcha. Envíe identifier, password, captchaId y answer a POST /auth/login. Cada intento requiere un desafío nuevo. Para escrituras con cookies copie vt_csrf a X-CSRF-Token. Para Bearer utilice el JWT de acceso. GET /auth/me devuelve el usuario de la sesión. POST /auth/refresh rota el token de actualización. POST /auth/logout revoca la sesión.

POST /auth/forgot-password recibe email y devuelve 202. POST /auth/reset-password recibe token y password. POST /auth/change-password recibe currentPassword y newPassword. GET /users, /roles, /permissions y /audit requieren permisos administrativos. El portal usa /client/summary, /client/reservations, /client/quotations y /client/sales. GET /health informa del proceso y GET /health/ready comprueba la base.

Los errores de autenticación, permisos y límite de solicitudes usan 401, 403 y 429 respectivamente. Consulte /api/docs-json en desarrollo para el inventario de rutas.

## Diagnóstico de sesión

El login con CAPTCHA correcto y credenciales válidas devuelve 200. Un CAPTCHA inválido devuelve 400. La renovación de navegador envía un objeto vacío, la cookie vt_refresh y el encabezado X-CSRF-Token. Una sesión ausente, inválida o ya rotada devuelve 401. La ausencia de CSRF con cookies de sesión devuelve 403. Un 429 indica límite de solicitudes. El filtro global conserva códigos técnicos y marcos de aplicación sin imprimir argumentos. Si se registra P2022 o 42703, revise el esquema y GET /api/health/ready. No publique cuerpos, enlaces de recuperación, cabeceras ni cookies al reportar un fallo.

## Recuperación y asistente

- POST /api/auth/forgot-password acepta email. Devuelve 202 al admitir una solicitud, 503 si falta configuración o esquema y 429 por exceso de solicitudes. La entrega se registra por separado.
- POST /api/assistant/query recibe question de 3 a 240 caracteres. Devuelve title, detail y rows. Exige dashboard.view, permisos por tema y protección CSRF en sesión web. Admite hasta 15 solicitudes por minuto por IP. Un ejemplo de pregunta es «¿Cuánto vendimos hoy?».
- GET /api/customers y GET /api/suppliers admiten active=true por defecto, active=false para bajas y active=all para gestión e históricos.

- GET /api/quotations/conditions requiere quotations.read y devuelve únicamente quotationConditions. Las conversiones a venta exigen sales.write y el permiso de escritura de la cotización o reserva.
- POST /api/assistant/query admite además flujo de caja con finance.read y reservas próximas con reservations.read.
