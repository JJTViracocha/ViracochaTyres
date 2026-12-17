# Matriz académica · demostración sin uso comercial

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

Los archivos de pruebas indicados se encuentran en backend/scripts. Los resultados locales corresponden al entorno descrito en [Resultados](RESULTADOS_PRUEBAS.md). Se verificó Neon con Nest local. La aplicación pública sigue pendiente.

| Nº y requisito | Estado | Archivos e implementación | Prueba y evidencia | Pendiente |
|---|---|---|---|---|
|1 Objetivo|Implementado|README.md, gestión comercial e inventario|Revisión del objetivo frente a los módulos|Validación docente|
|2 Menú|Parcial|frontend/src/routes/AppRoutes.tsx y layouts, navegación por permisos|audit.test.js verificó coherencia de menú y rutas|Recorrer interfaz por rol|
|3 CRUD lógico|Probado localmente en muestra|modules/contacts y used-tires en backend/src|trade-postgres.js verificó GET, PATCH, DELETE y restauración de llanta|Extender a cada entidad|
|4 React|Probado localmente|frontend/src/main.tsx y App.tsx|Build Vite correcto|Navegador publicado|
|5 NestJS|Probado localmente|backend/src/main.ts y app.module.ts|Compilación y API en memoria correctas|HTTP por red|
|6 Validaciones|Parcial|EntityForm.tsx, DTO y ValidationPipe|lint, audit.test.js y rechazos 400 en QA|Formularios en navegador|
|7 PDF|Probado localmente|frontend/src/utils/pdf.ts y modules/reports|report-pdf-test.js generó 17 PDF legibles por pdfinfo|Inspección de diseño y descarga móvil|
|8 Gráficos|Parcial|frontend/src/pages/admin/Dashboard.tsx y modules/dashboard|trade-postgres.js verificó ventas y flujo, React compiló|Renderizado de gráficos|
|9 Contraseñas|Probado localmente en lógica|PasswordStrength.tsx y backend/src/common/security.ts|auth-postgres.js comprobó puntajes débil, intermedio y válido, y almacenamiento Argon2id|Ver medidor en pantalla|
|10 Acceso y permisos|Probado localmente en muestra|modules/auth, guards y captcha.ts|roles-postgres.js probó nueve roles, CAPTCHA y respuestas 403|Permisos completos y cuenta real|
|11 Bloqueo|Probado localmente|auth.service.ts|auth-postgres.js y audit.test.js verificaron tercer fallo y desbloqueo por tiempo|Repetir en navegador QA|
|12 Correo real|Parcial|mail.ts y send-reset.py|Recepción SMTP local confirmada por el titular. Tokens vencidos y usados rechazados en QA|Recuperación completa y API HTTPS en producción|
|13 Bitácora|Parcial|modules/audit y auth.service.ts|auth-postgres.js comprobó eventos de ingreso, salida, usuario, IP, agente y fecha|Revisar IP detrás del proxy y presentación de hora local|
|14 Responsive|Pendiente|frontend/src/index.css, layouts y formularios|Firefox falló antes de abrir la aplicación|375, 768 y 1366 px|
|15 Swagger|Probado localmente en esquema|backend/src/main.ts|openapi-test.js verificó 105 rutas, docs-json 200 en memoria|Swagger local contra Neon confirmado. Falta exposición controlada|
|16 GitHub|En ejecución|scripts/github-private.py|Revisión local de candidatos|Confirmar repositorio privado y SHA remoto|
|17 Publicación|Pendiente|render.yaml y configure-vercel.mjs|Proxy generado en temporal, build /api aprobado|Autorización, servicios y URLs|
|18 Docker|Probado localmente|Dockerfile, docker-compose.yml y scripts/docker-check.py|8 controles satisfactorios, incluido reinicio con foto y producto|Ninguno para Compose local|
|19 Kubernetes|Implementado sin despliegue|deploy/kubernetes.yaml, kustomization.yaml y migration/job.yaml|Lectura YAML correcta|Kustomize, API, pods, PVC y probes|
|20 Asistente|Probado localmente en muestra|modules/dashboard/assistant.ts y Assistant.tsx|trade-postgres.js verificó respuestas con datos QA, consulta prohibida 403 y orden destructiva 400|Más consultas por rol y uso desde interfaz|
