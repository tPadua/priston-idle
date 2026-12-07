param([int]$Port=3019,[switch]$Build)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$env:PRISONIDLE_NEXT_DIST_DIR='.next-menoli-admin-quests'
$env:PWEB_ASSET_ROOT=Join-Path (Get-Location) '.pweb-stage-assets'
$env:NEXT_TELEMETRY_DISABLED='1'
if($Build -or -not(Test-Path "$env:PRISONIDLE_NEXT_DIST_DIR/BUILD_ID")){
  & node node_modules/next/dist/bin/next build --webpack
  if($LASTEXITCODE -ne 0){throw 'Build falhou.'}
}
& node node_modules/next/dist/bin/next start -H 127.0.0.1 -p $Port
