# Start Penny in Docker and open it in the browser.
# Safe to run again: it rebuilds only what changed and keeps your data in the penny-data volume.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\..")
$url = "http://127.0.0.1:41234"
$container = if ($env:PENNY_CONTAINER_NAME) { $env:PENNY_CONTAINER_NAME } else { "penny" }
$volume = if ($env:PENNY_VOLUME_NAME) { $env:PENNY_VOLUME_NAME } else { "penny-data" }
$image = "penny:" + $(if ($env:PENNY_IMAGE_TAG) { $env:PENNY_IMAGE_TAG } else { "latest" })

# Docker writes "no such volume/container" to stderr. Under ErrorActionPreference=Stop a native
# stderr line is terminating in Windows PowerShell 5.1, so expected misses run with Continue.
function Invoke-Quiet {
    param([scriptblock]$Command)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $Command *> $null
        return ($LASTEXITCODE -eq 0)
    } finally {
        $ErrorActionPreference = $previous
    }
}
function Invoke-QuietOutput {
    param([scriptblock]$Command)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $out = & $Command 2>$null
        if ($LASTEXITCODE -ne 0) { return $null }
        return ($out -join "`n")
    } finally {
        $ErrorActionPreference = $previous
    }
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Write-Host "Docker is not installed. Get it from https://www.docker.com/products/docker-desktop/ and try again."; exit 1 }
if (-not (Invoke-Quiet { docker version })) { Write-Host "Docker is not running. Start Docker Desktop and try again."; exit 1 }

# Lets the update check compare the running version with the newest one.
$env:PENNY_COMMIT = (git rev-parse --short HEAD 2>$null)
if (-not $env:PENNY_COMMIT) { $env:PENNY_COMMIT = "unknown" }

New-Item -ItemType Directory -Force imports | Out-Null

# An install from before 0.4 keeps its data in another volume. Copy it into penny-data once, with the app stopped
# so the database is consistent; the old volume is removed only after the new one comes up healthy.
$script:OldVolume = $null
function Move-DataVolume {
    if (Invoke-Quiet { docker volume inspect $volume }) { return $true }
    $old = Invoke-QuietOutput { docker inspect $container --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' }
    if (-not $old -or $old -eq $volume) { return $true }
    Write-Host "Moving your data to the penny-data volume (one time)..."
    docker stop $container *> $null
    docker volume create $volume *> $null
    docker run --rm --user 0 --entrypoint sh -v "${old}:/from:ro" -v "${volume}:/to" $image -c "cp -a /from/. /to/"
    if ($LASTEXITCODE -ne 0) {
        docker volume rm $volume *> $null
        Write-Host "Could not copy your data. Nothing was changed."
        return $false
    }
    # The old container still holds the name and the old volume; compose makes a new one.
    docker rm $container *> $null
    $script:OldVolume = $old
    return $true
}
function Remove-OldVolume {
    if ($script:OldVolume) { if (Invoke-Quiet { docker volume rm $script:OldVolume }) { Write-Host "Removed the old data volume." } }
}

if (-not (Move-DataVolume)) { exit 1 }

Write-Host "Building and starting Penny (the first build takes a few minutes)..."
docker compose up -d --build --remove-orphans
if ($LASTEXITCODE -ne 0) { Write-Host "Build failed. See the messages above."; exit 1 }

for ($i = 0; $i -lt 40; $i++) {
    if ((Invoke-QuietOutput { docker inspect --format "{{.State.Health.Status}}" $container }) -eq "healthy") {
        Write-Host "Penny is running at $url"
        Remove-OldVolume
        Start-Process $url
        exit 0
    }
    Start-Sleep 3
}
Write-Host "Penny did not become healthy. Logs:"
docker compose logs --tail 30 penny
exit 1
