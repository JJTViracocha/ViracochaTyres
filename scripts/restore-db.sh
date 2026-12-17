#!/usr/bin/env bash
# Restaura un respaldo SQL. ADVERTENCIA: reemplaza el contenido actual de la base. Uso: ./scripts/restore-db.sh archivo.sql
set -e
[ -f "$1" ] || { echo "Indique el archivo de respaldo: ./scripts/restore-db.sh archivo.sql"; exit 1; }
read -r -p "Esto reemplazará los datos actuales de la base. ¿Continuar? (escriba SI): " ok
[ "$ok" = "SI" ] || { echo "Cancelado."; exit 1; }
U="${POSTGRES_USER:-viracocha}"; D="${POSTGRES_DB:-viracochatyres}"
docker exec viracochatyres-db psql -U "$U" -d "$D" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
docker exec -i viracochatyres-db psql -U "$U" -d "$D" < "$1"
echo "Restauración completada."
