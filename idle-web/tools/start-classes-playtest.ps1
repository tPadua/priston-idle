param([int]$Port=3018,[switch]$Build)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$env:PRISONIDLE_NEXT_DIST_DIR='.next-menoli-skills-complete'
$env:PWEB_ASSET_ROOT=Join-Path (Get-Location) '.pweb-stage-assets'
$env:PRISTON_RUNTIME_V2_PLAYER='1'
$env:NEXT_TELEMETRY_DISABLED='1'
# O servidor de jogo normal não deve herdar o modo QA nem os dados sintéticos.
Remove-Item Env:PRISTON_ENABLE_SKILL_QA -ErrorAction SilentlyContinue
Remove-Item Env:PRISTON_LOCAL_DATA_DIR -ErrorAction SilentlyContinue
if (-not (Test-Path -LiteralPath (Join-Path $env:PWEB_ASSET_ROOT 'stages'))) {
  throw 'Corpus de mapas ausente em .pweb-stage-assets/stages.'
}
if($Build -or -not(Test-Path -LiteralPath "$env:PRISONIDLE_NEXT_DIST_DIR/BUILD_ID")){
  & node node_modules/next/dist/bin/next build
  if($LASTEXITCODE -ne 0){throw 'Build falhou.'}
}
& node node_modules/next/dist/bin/next start -H 127.0.0.1 -p $Port


