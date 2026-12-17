# Resultados del 16 de diciembre de 2026

## Alcance

Se ejecutó Nest con Express, Prisma y PostgreSQL temporal monousuario. Las solicitudes HTTP se transportaron en memoria. El adaptador de ensayo de scripts/standalone-pg.js ejecuta SQL en PostgreSQL, sin conectarse por TCP. Los servicios Axios de autenticación se compilaron usando un transporte de prueba. Las pruebas no observaron una instalación publicada.

| Comprobación | Resultado y evidencia |
|---|---|
| Dependencias | Instalaciones existentes. Se reutilizó la comprobación previa npm ls y npm ci en modo dry-run. No se reinstaló desde Internet. |
| TypeScript | npm run lint pasó en ambos paquetes. Es tsc con controles de símbolos sin usar, no ESLint. |
| Compilación | npm run build pasó en ambos proyectos. Vite advierte de módulos grandes. |
| Prisma | Validación correcta. Se usaron las cuatro migraciones en entornos temporales. Sin migraciones nuevas. |
| npm test | 9 casos Node y 3 pruebas Python aprobadas. Pruebas de correo con transporte sustituido. |
| Swagger | 105 rutas, 134 operaciones y 43 esquemas en la generación local. docs-json 200 en memoria. UI pendiente. |
| Autenticación | Login, refresh, reutilización y revocación, cierre, JWT, CAPTCHA, CSRF, bloqueo al tercer fallo y vencimiento simulado pasaron. Se verificó 429 con 11 solicitudes en una ventana independiente. |
| Recuperación | 503 sin configuración. Entrega interceptada con 202 y contraseña cambiada con 200. Segundo uso rechazado con 400. Sesiones revocadas. |
| Permisos | Nueve perfiles con comprobación de permisos efectivos, ingreso, cambio obligatorio, segundo ingreso y rutas representativas. VENDEDOR obtiene condiciones con 200 y configuración completa con 403. No se cubrieron las 134 operaciones para cada combinación. |
| Auditoría | Eventos, IP, agente, hora, ID de usuario y ausencia de correo del usuario de prueba, contraseñas y tokens en los eventos examinados. |
| Clientes | Alta, edición, baja, exclusión del listado normal, filtros, reactivación y persistencia del ID. |
| Comercio | Proveedor, producto, almacenes, recepción parcial, dañados, exceso y duplicados, transferencias, reserva, vencimiento, anticipo, venta, sobreventa, pagos, recibos, garantía, devolución, revisión, descuento, cotización, conversión única, gasto, reverso y cierre comprobados. |
| Dashboard | Estado inicial vacío con utilidad nula. Ventas netas de Bs 500 en el escenario de integración y flujo neto de caja de Bs 120. Se comprobó la serie mensual, sin renderizado visual. |
| Reportes | 17 consultas. Se contrastó el importe de ventas. La prueba separada de PDF produjo una página y confirmó el documento y cliente por extracción de texto. |
| Asistente | Ventas, llantas, mínimo, ranking, clientes, proveedores, inmovilizados, tendencia, cotizaciones, caja y vencimientos. Respuesta sin ventas, rechazo de escritura y denegación por perfil. |
| QA inicial | Ocho ingresos con contraseña temporal y Argon2id en clúster separado, bloqueo de acceso al panel antes del cambio y cierre correcto. Cero sesiones activas, productos, llantas, existencias y operaciones revisadas al finalizar. |
| Bases de destino | Diagnóstico local EPERM y Neon EAI_AGAIN. Ambos destinos inaccesibles. No hay respaldo, restauración ni limpieza de esos destinos. |
| Brevo | npm run smtp:brevo falló tras reintentos. No se pudo verificar autenticación ni remitente y no se envió mensaje. |
| Navegador | Vite falló con EPERM. Chrome y Firefox headless fallaron incluso al abrir una página en blanco. QA PostgreSQL no pudo crear socket. Sin validación visual de escritorio, tablet o móvil. |
| Dependencias vulnerables | npm audit en línea falló con EAI_AGAIN en ambos proyectos. El análisis offline carece de evidencia actual de avisos. |
| Docker | Compose y perfil app válidos con config -q. Daemon inaccesible. Sin arranque ni prueba de persistencia. |
| Kubernetes | YAML, tres selectores y servicios, probes, recursos, PVC, seguridad y generador de Secret revisados. Sin kubectl, Minikube ni ejecución. |
| GitHub | gh informa una cuenta activa en estado de error. Git no reconoce la copia. Exclusiones verificadas en un repositorio temporal. Historial y remoto pendientes. |
| Plataformas | Render YAML comprobado. Vercel dispone del generador de rutas probado previamente. No hay publicación ni URL verificada. |

## Incidencias durante la ejecución

Un ensayo inicial excedió la ventana de 60 segundos al ampliar el flujo comercial. Se independizó la prueba del límite sin cambiar el guard. Otro ensayo detectó una colisión entre direcciones de dos usuarios de QA. Se separaron los identificadores. Se repitió la integración con éxito. El bloqueo simultáneo se ejercitó con exclusión simulada y sigue pendiente la concurrencia de conexiones PostgreSQL reales.

## Reproducción segura

Con dependencias presentes en ambos proyectos, desde la raíz y como usuario sin privilegios de sistema:

```bash
(cd frontend && npm run lint && npm run build)
(cd backend && npm run lint && npm run build && npx --no-install prisma validate && npm test && npm run test:auth:pg)
bash scripts/check-report.sh
```

Estas pruebas no necesitan la contraseña de ninguna cuenta existente. No ejecutar test:e2e histórico sobre la instalación del negocio.
