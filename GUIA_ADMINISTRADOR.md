# Administración de ViracochaTyres

## Verificación previa a la apertura

1. Confirmar el destino con el propietario. La instalación local configurada y Neon son entornos distintos. No asumir que Neon es producción.
2. Revisar la copia de seguridad, el gestor de migraciones y la presencia de las dos columnas de recuperación. Comprobar el SUPERADMIN desde una sesión autorizada sin restablecer su clave.
3. Revisar Configuración. Datos oficiales de referencia: ViracochaTyres, Bolivia, +591 77278566, viracochatyres@gmail.com y [WhatsApp](https://wa.me/59177278566). Confirmar los datos guardados antes de generar documentos. No completar NIT, dirección ni horarios por suposición.
4. Revisar permisos reales. Los roles nuevos se sincronizan al iniciar la API. La sincronización conserva personalizaciones de perfiles ya existentes. Comparar con [la matriz](MATRIZ_DE_PERMISOS.md).
5. Verificar caja, depósitos, sectores, ubicaciones, categorías y marcas. Registrar el producto de catálogo con código único, precio, costo, mínimo, medida y fotos. Verificar el movimiento al recibir una compra. Para usadas registrar cada unidad, condición y trilla. No iniciar el registro real en la base temporal de pruebas.

## Diagnóstico y respaldo

En backend se puede diagnosticar sin modificar datos.

```bash
node scripts/backup-verified.js local
node scripts/backup-verified.js neon
```

El script lee la URL local del entorno privado de backend o selecciona la conexión directa coincidente de Neon. Comprueba el esquema público, diez tablas y el rol SUPERADMIN. Es una comprobación de compatibilidad, no una prueba de propiedad. Verifique manualmente proyecto, rama y base antes de elegir **solo uno** de los siguientes comandos.

```bash
node scripts/backup-verified.js local --backup
node scripts/backup-verified.js neon --backup
```

El script utiliza pg_dump en formato personalizado, revisa el índice de pg_restore y comprueba la lectura del archivo completo. Guarda el respaldo y manifiesto con fecha, destino y SHA-256 en un directorio privado nuevo bajo el hogar, fuera del repositorio. Para Neon se requiere libpq compatible con certificados del sistema. Si falta acceso, el archivo es parcial o cualquier verificación falla, detenerse. La generación real no se pudo ejecutar en este entorno.

## Recuperación y limpieza

Verificar la suma del archivo con el manifiesto. Restaurar a una base de ensayo vacía independiente usando pg_restore con --exit-on-error, sin --clean. Revisar recuentos, relaciones, índices, roles, permisos y capacidad de autenticación. Restringir el acceso y proteger el respaldo en reposo. Antes de cualquier sustitución de producción solicitar autorización.

Para la limpieza, inventariar los ID ficticios y dependencias en la copia, en especial User.customerId, anticipos, recibos, garantías y movimientos. No borrar usuarios, registros de acceso, configuración, estructura, migraciones, roles ni permisos por defecto. Confirmar qué catálogos y ubicaciones se conservan. Ensayar la operación completa en transacción aislada, verificar que ninguna referencia real se pierde y comparar recuentos antes de confirmar. No existe una limpieza automática en el arranque. No se ejecutó limpieza.

## Seguridad diaria

- Use cuentas individuales. Gestione roles desde el panel y compruebe los accesos denegados en auditoría. Investigue bloqueos o reutilización de sesiones. Un vencimiento pasivo no prueba un cierre voluntario.
- Tras tres errores la cuenta queda bloqueada quince minutos. Para recuperar, utilice el formulario y compruebe los eventos de solicitud, aceptación o fallo SMTP. El enlace más reciente caduca en quince minutos.
- Revise ingresos y egresos antes del cierre. Una devolución requiere revisión previa al reingreso. No reabra una caja para encubrir diferencias.
- Restrinja manualmente el archivo privado original a su propietario. No se modificaron sus permisos por instrucción expresa. No comparta el listado de claves de QA. Una vez realizado el cambio obligatorio, las claves iniciales dejan de servir.
