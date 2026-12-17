# Plan de ejecución del 17 de diciembre de 2026

**Estado al 17/12/2026.** Docker y Compose concluidos en QA local. GitHub privado en preparación. Las entradas anteriores sobre fallos de Docker se conservan como historial.

Se sustituyó una contraseña local coincidente en backend/.env.example por un valor ficticio. Revisar historial antes de subir. Desde la raíz ejecutar `python3 scripts/github-private.py --publish` con la cuenta de GitHub prevista. Antes de exponer el backend, coordinar la rotación del SUPERADMIN con el titular. Render usa Dockerfile en la raíz y /api/health/ready. Una vez confirmado el origen HTTPS de Render, generar frontend/vercel.json desde frontend con RENDER_API_ORIGIN y node scripts/configure-vercel.mjs. Usar VITE_API_URL=/api.

**Orden vigente** — Neon → Docker y Compose → Git y GitHub → Render → Vercel → Brevo HTTPS → Kubernetes → pruebas integrales publicadas → verificación final de los 20 requisitos. Se conservan los números históricos.

| Fase | Estado | Evidencia y siguiente control |
|---|---|---|
|1 Auditoría|En ejecución|Árbol visible revisado. Falta historial del clon real y procesos del host.|
|2 Secretos y respaldo|Probado localmente|Respaldo SHA-256 verificado. El informe del titular confirma ensayo aislado y coincidencia de identidad, credencial y RBAC.|
|3 Correo local|Probado localmente|SMTP local comprobado por el titular mediante recepción real en viracochatyres@gmail.com desde Arch Linux después de autorizar su IP pública. La restricción de IP es la causa probable. Quedan pendientes el flujo completo de recuperación y Brevo HTTPS desde producción.|
|4 Funcionalidad|Implementado parcialmente|Cambios en correo, fotos y estados. Faltan escenarios de concurrencia e importación.|
|5 Pruebas|Probado localmente con alcance parcial|Ver RESULTADOS_PRUEBAS.md. Faltan navegador y TCP.|
|6 Docker|Probado localmente|Fase concluida el 17/12/2026. Ocho controles satisfactorios.|
|7 GitHub|En ejecución|Publicación privada autorizada. Falta validar Git y gh en el equipo y confirmar el SHA remoto.|
|8 Neon|Probado en producción (base de datos)|Cerrada. Commit y relectura de 207 filas, prueba de la API local contra Neon, login, CAPTCHA y salida confirmados. Fotos verificadas por tipo.|
|9 Render|Pendiente|Requiere 7 y 8, variables y autorización.|
|10 Vercel|Pendiente|Demostración académica confirmada. Faltan proxy y autorización.|
|11 Integración|Pendiente|Validar orígenes, TLS, cookies y persistencia.|
|12 Correo de producción|Pendiente|Prueba única con buzón controlado y logs.|
|13 Producción|Pendiente|Pruebas no destructivas en URLs reales.|
|14 Kubernetes|Implementado|YAML analizado. Falta construir y ejecutar en clúster.|
|15 Requisitos|En ejecución|Matriz con alcance por punto.|
|16 Documentación|Implementado|Actualizar con URLs y resultados cuando existan.|

La base de Neon está operativa. La web y la API públicas siguen pendientes. No hay limpieza autorizada. Antes de publicar, revisar con el titular la rotación del SUPERADMIN. No modificar su contraseña sin autorización específica.

[Plan autorizado de Neon](PLAN_MIGRACION_NEON.md)
