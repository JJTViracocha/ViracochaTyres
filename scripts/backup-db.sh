#!/usr/bin/env bash
# Respaldo de PostgreSQL (requiere el contenedor en ejecución). Uso: ./scripts/backup-db.sh [archivo.sql]
set -e
OUT="${1:-backup_viracochatyres_$(date +%Y%m%d_%H%M%S).sql}"
docker exec viracochatyres-db pg_dump -U "${POSTGRES_USER:-viracocha}" -d "${POSTGRES_DB:-viracochatyres}" --no-owner > "$OUT"
echo "Respaldo creado: $OUT"
