param([int]$Port = 3013, [switch]$Build)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodeExe = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $env:ProgramFiles 'nodejs\node.exe' }
if (-not (Test-Path -LiteralPath $nodeExe)) { throw 'Node.js não foi encontrado.' }
$env:PRISONIDLE_NEXT_DIST_DIR = '.next-menoli-first-map-prod'
$env:NEXT_TELEMETRY_DISABLED = '1'
$env:PWEB_ASSET_ROOT = Join-Path $projectRoot '.pweb-stage-assets'
if (-not (Test-Path -LiteralPath (Join-Path $env:PWEB_ASSET_ROOT 'stages'))) { throw 'Corpus de mapas ausente em .pweb-stage-assets/stages.' }
if ($Build -or -not (Test-Path -LiteralPath (Join-Path $env:PRISONIDLE_NEXT_DIST_DIR 'BUILD_ID'))) {
  & $nodeExe node_modules/next/dist/bin/next build --webpack
  if ($LASTEXITCODE -ne 0) { throw 'Build falhou.' }
}
Write-Host "Teste em http://127.0.0.1:$Port/playable-v02 — Ctrl+C encerra."
& $nodeExe node_modules/next/dist/bin/next start -H 127.0.0.1 -p $Port
exit $LASTEXITCODE
