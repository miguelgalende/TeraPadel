# Requiere Docker Compose y PowerShell 7. La validación restaura la copia en un contenedor aislado.
$ErrorActionPreference = 'Stop'

function Ejecutar-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) {
        throw "Docker terminó con código $LASTEXITCODE."
    }
}

Push-Location (Join-Path $PSScriptRoot '..')
$temporal = 'terapadel-' + [Guid]::NewGuid().ToString('N')
$verificador = $null
try {
    $bd = Ejecutar-Docker compose exec -T backend sh -c 'case "$MONGODB_URI" in mongodb://mongodb:27017/*) uri=${MONGODB_URI%%\?*}; printf "%s" "${uri##*/}";; *) exit 8;; esac'
    if ($bd -notmatch '^[a-zA-Z0-9_-]+$') { throw 'El backend debe usar el MongoDB local de Compose.' }

    $nombre = (Get-Date -Format 'yyyy-MM-dd_HHmmss') + '-' + $temporal.Substring(10, 8)
    $destino = (New-Item -ItemType Directory -Force (Join-Path '.backups' $nombre)).FullName
    if (!(Test-Path -LiteralPath $destino -PathType Container)) { throw 'No se pudo crear la carpeta de copia.' }

    Ejecutar-Docker compose exec -T mongodb mongodump --quiet --db $bd "--archive=/tmp/$temporal.mongo.gz" --gzip
    Ejecutar-Docker compose cp "mongodb:/tmp/$temporal.mongo.gz" (Join-Path $destino 'mongo.archive.gz')
    Ejecutar-Docker compose exec -T backend tar -czf "/tmp/$temporal.imagenes.tar.gz" -C /app/uploads .
    Ejecutar-Docker compose cp "backend:/tmp/$temporal.imagenes.tar.gz" (Join-Path $destino 'imagenes.tar.gz')
    $huellas = foreach ($archivo in @('mongo.archive.gz', 'imagenes.tar.gz')) {
        (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $destino $archivo)).Hash.ToLowerInvariant() + '  ' + $archivo
    }
    [IO.File]::WriteAllText((Join-Path $destino 'SHA256SUMS'), ($huellas -join "`n") + "`n")

    $verificador = Ejecutar-Docker run --rm -d --name "$temporal-verificacion" mongo:7.0
    $listo = $false
    for ($intento = 0; $intento -lt 25; $intento++) {
        docker exec $verificador mongosh --quiet --eval 'db.adminCommand({ping:1})' 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { $listo = $true; break }
        Start-Sleep -Seconds 1
    }
    if (!$listo) { throw 'El MongoDB aislado no respondió.' }

    foreach ($archivo in @('mongo.archive.gz', 'imagenes.tar.gz', 'SHA256SUMS')) {
        Ejecutar-Docker cp (Join-Path $destino $archivo) "${verificador}:/tmp/$archivo"
    }
    Ejecutar-Docker exec -w /tmp $verificador sha256sum -c SHA256SUMS
    Ejecutar-Docker exec $verificador mongorestore --quiet --archive=/tmp/mongo.archive.gz --gzip
    Ejecutar-Docker exec $verificador mkdir -p /tmp/imagenes-verificadas
    Ejecutar-Docker exec $verificador tar -xzf /tmp/imagenes.tar.gz -C /tmp/imagenes-verificadas
    $resumen = Ejecutar-Docker exec $verificador mongosh --quiet $bd --eval 'print(JSON.stringify({clubes:db.clubes.countDocuments(), pistas:db.pistas.countDocuments(), reservas:db.reservas.countDocuments()}))'
    $imagenes = Ejecutar-Docker exec $verificador sh -c 'find /tmp/imagenes-verificadas -type f | wc -l'
    $locales = Ejecutar-Docker exec $verificador mongosh --quiet $bd --eval 'print(db.clubes.distinct("imagenClub").concat(db.pistas.distinct("imagenPista")).filter(x => typeof x === "string" && /^\/imagenes\/[0-9a-f-]{36}\.(jpg|png)$/.test(x)).join("\n"))'
    foreach ($ruta in @($locales | Where-Object { $_ -match '^/imagenes/[0-9a-f-]{36}\.(jpg|png)$' } | Sort-Object -Unique)) {
        Ejecutar-Docker exec $verificador test -s ("/tmp/imagenes-verificadas/" + [IO.Path]::GetFileName($ruta))
    }
    @("Restauración verificada en contenedor aislado.", "Base: $bd", "Documentos: $resumen", "Imágenes restauradas: $imagenes") |
        Set-Content -LiteralPath (Join-Path $destino 'verificacion.txt') -Encoding utf8NoBOM
    Get-Content -LiteralPath (Join-Path $destino 'verificacion.txt')
    Write-Output "Copia: $destino"
} finally {
    if ($verificador) { docker stop $verificador 2>$null | Out-Null }
    docker compose exec -T mongodb rm -f "/tmp/$temporal.mongo.gz" 2>$null | Out-Null
    docker compose exec -T backend rm -f "/tmp/$temporal.imagenes.tar.gz" 2>$null | Out-Null
    Pop-Location
}
