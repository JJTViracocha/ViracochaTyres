# Matriz de permisos iniciales

Generada a partir de backend/src/common/security.ts. Sí indica permiso incluido. El guard exige todos los permisos declarados y SUPERADMIN tiene acceso completo. Las asignaciones personalizadas existentes pueden diferir.

| Permiso | SUPERADMIN | ADMIN | VENDEDOR | INVENTARIO | CAJERO | GERENTE | CONTADOR | AUDITOR | CLIENTE |
|---|---|---|---|---|---|---|---|---|---|
| dashboard.view | Sí | Sí | Sí | Sí | Sí | Sí | Sí | Sí | — |
| products.read | Sí | Sí | Sí | Sí | — | Sí | — | — | — |
| products.write | Sí | Sí | — | Sí | — | — | — | — | — |
| used_tires.read | Sí | Sí | Sí | Sí | — | Sí | — | — | — |
| used_tires.write | Sí | Sí | — | Sí | — | — | — | — | — |
| warehouses.read | Sí | Sí | Sí | Sí | — | Sí | — | — | — |
| warehouses.write | Sí | Sí | — | Sí | — | — | — | — | — |
| inventory.read | Sí | Sí | Sí | Sí | — | Sí | — | — | — |
| inventory.adjust | Sí | Sí | — | Sí | — | — | — | — | — |
| inventory.transfer | Sí | Sí | — | Sí | — | — | — | — | — |
| purchases.read | Sí | Sí | — | Sí | Sí | Sí | Sí | — | — |
| purchases.write | Sí | Sí | — | Sí | — | — | — | — | — |
| sales.read | Sí | Sí | Sí | — | Sí | Sí | Sí | — | — |
| sales.write | Sí | Sí | Sí | — | — | — | — | — | — |
| quotations.read | Sí | Sí | Sí | — | — | Sí | — | — | — |
| quotations.write | Sí | Sí | Sí | — | — | — | — | — | — |
| reservations.read | Sí | Sí | Sí | — | Sí | Sí | — | — | — |
| reservations.write | Sí | Sí | Sí | — | — | — | — | — | — |
| payments.read | Sí | Sí | Sí | — | Sí | Sí | Sí | — | — |
| payments.write | Sí | Sí | — | — | Sí | — | — | — | — |
| finance.read | Sí | Sí | — | — | Sí | Sí | Sí | — | — |
| finance.write | Sí | Sí | — | — | Sí | — | — | — | — |
| customers.read | Sí | Sí | Sí | — | Sí | Sí | Sí | — | — |
| customers.write | Sí | Sí | Sí | — | — | — | — | — | — |
| suppliers.read | Sí | Sí | — | Sí | Sí | Sí | Sí | — | — |
| suppliers.write | Sí | Sí | — | — | — | — | — | — | — |
| inquiries.read | Sí | Sí | Sí | — | — | Sí | — | — | — |
| inquiries.write | Sí | Sí | Sí | — | — | — | — | — | — |
| reports.view | Sí | Sí | Sí | Sí | Sí | Sí | Sí | — | — |
| settings.read | Sí | Sí | — | — | — | — | — | — | — |
| settings.write | Sí | Sí | — | — | — | — | — | — | — |
| users.read | Sí | Sí | — | — | — | — | — | — | — |
| users.write | Sí | Sí | — | — | — | — | — | — | — |
| roles.manage | Sí | — | — | — | — | — | — | — | — |
| audit.read | Sí | Sí | — | — | — | — | — | Sí | — |
| client_portal.view | Sí | Sí | — | — | — | — | — | — | Sí |

Se contrastó la lista efectiva de cada perfil contra esta definición en la integración temporal. La prueba de rutas es selectiva. Las conversiones a venta requieren también sales.write. El asistente requiere dashboard.view y permisos adicionales por tema.
