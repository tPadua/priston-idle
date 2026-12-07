param([int]$Port=3018,[switch]$Build)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$nodeExe=Join-Path $env:ProgramFiles 'nodejs\node.exe'
$env:PRISONIDLE_NEXT_DIST_DIR='.next-menoli-pweb-camera-targets'
$env:PWEB_ASSET_ROOT=Join-Path $projectRoot '.pweb-stage-assets'
$env:NEXT_TELEMETRY_DISABLED='1'
if($Build -or -not(Test-Path -LiteralPath (Join-Path $env:PRISONIDLE_NEXT_DIST_DIR 'BUILD_ID'))){
  & $nodeExe node_modules/next/dist/bin/next build --webpack
  if($LASTEXITCODE -ne 0){throw 'Build falhou.'}
}
Write-Host "Câmera, nomes e retrato 3D: http://127.0.0.1:$Port/playable-v02 — Ctrl+C encerra."
& $nodeExe node_modules/next/dist/bin/next start -H 127.0.0.1 -p $Port
exit $LASTEXITCODE
