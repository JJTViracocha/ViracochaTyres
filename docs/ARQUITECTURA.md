# Arquitectura

```
React (frontend)  ──HTTP/JSON──▶  NestJS (backend)  ──Prisma──▶  PostgreSQL
 services/*.ts (Axios)            modules/* (controller + service + DTO)
```

## Frontend
Se conservó el frontend original (mismas pantallas, estilos y componentes). Los servicios de `src/services` dejaron de usar localStorage y llaman a la API mediante Axios (`api.ts`, `VITE_API_URL`). El hook `useData` consulta los servicios y se refresca cuando una operación de escritura termina (`changes.ts`). Si la API no responde se muestra un aviso claro. Se agregaron: Cotizaciones, Recibos, transferencias, inventario por depósito/sector/ubicación, revisión de devoluciones y configuración de la empresa.

## Backend (NestJS)
Un módulo por funcionalidad en `backend/src/modules`: settings, products (con categorías y marcas), used-tires, warehouses (depósitos, sectores y ubicaciones), inventory (stock, movimientos, ajustes, transferencias), contacts (clientes/proveedores), payments (pagos y recibos), purchases, sales (ventas, devoluciones, garantías), reservations, quotations, finance (caja y gastos), reports, dashboard y public (catálogo y consultas).

- **DTO + class-validator**: validación de entrada con mensajes en español (`ValidationPipe` global).
- **Transacciones**: `PrismaService.run()` envuelve las operaciones transaccionales; si una regla falla se revierte todo.
- **Concurrencia**: actualizaciones condicionales (`updateMany` con estado esperado) y `SELECT … FOR UPDATE` en ventas, compras, reservas y cotizaciones; contadores atómicos para numeración (V-, C-, COT-, REC-…).
- **Inventario**: `StockLevel` (producto × ubicación, con `available` y `reserved`), restricción `CHECK >= 0`. Las llantas usadas son filas individuales (`UsedTire`) con depósito y ubicación.
- **Reportes/dashboard**: se calculan en memoria a partir de los datos reales de PostgreSQL (volumen de una PYME).

## Base de datos y seguridad

Prisma define 38 modelos. Las cuatro migraciones cubren estructura, restricciones, autenticación con RBAC y auditoría, y recuperación de contraseña. La API aplica throttling, CSRF, JWT y permisos en ese orden. El catálogo consulta productos y unidades publicados. El portal restringe datos por customerId. Consulte la auditoría de la raíz para conocer los límites de las pruebas.
