# Respaldo de PostgreSQL en Windows (PowerShell). Uso: .\scripts\backup-db.ps1
$out = "backup_viracochatyres_$(Get-Date -Format yyyyMMdd_HHmmss).sql"
docker exec viracochatyres-db pg_dump -U viracocha -d viracochatyres --no-owner | Out-File -Encoding utf8 $out
Write-Host "Respaldo creado: $out"
