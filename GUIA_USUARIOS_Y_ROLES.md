# Usuarios y roles

| Código | Responsabilidad y límites principales |
|---|---|
| SUPERADMIN | Administración integral, permisos y configuración crítica. Mantener una cuenta activa. |
| ADMIN | Administrador operativo, usuarios y reportes. No administra permisos de roles. |
| GERENTE | Supervisión y lectura comercial y financiera. Sin permisos de escritura de documentos. |
| VENDEDOR | Clientes, consultas, cotizaciones, reservas y ventas. Consulta pagos. No administra caja. |
| INVENTARIO | Almacenista. Productos, unidades usadas, depósitos, transferencias, ajustes y compras. |
| CAJERO | Registra cobros, pagos, caja y gastos. Consulta los documentos de referencia. |
| CONTADOR | Consulta de finanzas, documentos, pagos y reportes. Sin escritura de caja. |
| AUDITOR | Panel y auditoría. Sin permiso de caja ni operación comercial. |
| CLIENTE | Portal de cliente. No accede al panel interno. |

[Permisos iniciales por código](MATRIZ_DE_PERMISOS.md). Las cuentas con varios roles reúnen los permisos asignados. Las restricciones se aplican en NestJS. Algunas consultas del negocio actualizan automáticamente estados vencidos.

## Primer ingreso de pruebas

Se crearon ocho cuentas internas exclusivamente en un clúster temporal de QA. El archivo privado CREDENCIALES_INICIALES.txt está en la raíz con modo 0600. No copiarlo a Git ni usarlo en el negocio. CLIENTE se probó mediante registro en una prueba independiente. Ninguna cuenta del entorno comercial fue modificada. La instancia de QA puede desaparecer al limpiar el sistema temporal.

1. Iniciar QA según la [guía](GUIA_INSTALACION_Y_EJECUCION.md). Usar usuario y clave temporal en la pantalla de ingreso y resolver el CAPTCHA.
2. Abrir el perfil, establecer una contraseña única y volver a iniciar sesión. Hasta cambiarla, la API restringe las rutas de negocio.
3. Comprobar el menú y probar una operación permitida. Un 403 indica una operación sin permiso o un rechazo de seguridad. Revisar la sesión y consultar al administrador.
4. Cerrar la sesión desde el menú. El administrador puede revisar los eventos por ID de usuario.

## Asistente

En /admin/asistente se pueden escribir consultas en español, independientes entre sí. Por ejemplo, «¿Qué reservas vencen en 7 días?» o «¿Cuánto ingresó y cuánto salió de caja hoy?». Caja requiere finance.read y los vencimientos reservations.read. Conserve los permisos mínimos y no introduzca datos personales innecesarios.
