# Configura os caminhos esperados pelo jogo usando recursos já presentes no PC.
param(
  [string]$Origem,
  [switch]$Verificar
)

$ErrorActionPreference = 'Stop'
$raiz = (Get-Item -LiteralPath $PSScriptRoot).FullName
$pastasObrigatorias = @(
  'idle-web/game-data',
  'idle-web/generated-assets',
  'idle-web/.pweb-stage-assets',
  'idle-web/public/data',
  'idle-web/public/skill-models',
  'CHARACTERS/RAW/tmabcd',
  'MOBS/RAW',
  'MOBS/MANIFESTS'
)
$arquivosObrigatorios = @(
  'idle-web/lib/playable-v01/item-names.json',
  'idle-web/lib/ui/pweb-monster-names.json',
  'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json'
)
$pastasOpcionais = @(
  'idle-web/public/assets',
  'idle-web/public/item-review',
  'idle-web/public/login',
  'idle-web/public/menu-assets',
  'idle-web/public/menu-scenes',
  'idle-web/public/npc-models',
  'idle-web/public/pweb-assets',
  'idle-web/public/wasm-test',
  'idle-web/public/brand/prisonidle/ui',
  'idle-web/tests/fixtures',
  'bin/Client/wav',
  'bin/Client/image/Sinimage/Sound'
)
function RecursosAusentes([string]$Pasta) {
  $pastasObrigatorias | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $Pasta $_) -PathType Container)
  }
  $arquivosObrigatorios | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $Pasta $_) -PathType Leaf)
  }
}

if ($Verificar) {
  RecursosAusentes $raiz
  return
}
if (-not $Origem) { throw 'Informe a pasta raiz dos recursos locais com -Origem.' }
$diretorio = Get-Item -LiteralPath $Origem
if (-not $diretorio.PSIsContainer) { throw 'A origem dos recursos precisa ser uma pasta.' }
$origemAbsoluta = $diretorio.FullName
if ($origemAbsoluta -eq $raiz -or $origemAbsoluta.StartsWith("$raiz\", [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Escolha uma origem fora do clone.'
}
$faltando = @(RecursosAusentes $origemAbsoluta)
if ($faltando.Count) {
  throw "Recursos obrigatórios ausentes em $origemAbsoluta`n$($faltando -join "`n")"
}

foreach ($relativo in $pastasObrigatorias + $pastasOpcionais) {
  $fonte = Join-Path $origemAbsoluta $relativo
  if (-not (Test-Path -LiteralPath $fonte -PathType Container)) { continue }
  $destino = Join-Path $raiz $relativo
  if (Test-Path -LiteralPath $destino) {
    Write-Host "Preservado: $relativo"
    continue
  }
  [IO.Directory]::CreateDirectory((Split-Path -Parent $destino)) | Out-Null
  New-Item -ItemType Junction -Path $destino -Target $fonte | Out-Null
  Write-Host "Vinculado: $relativo"
}
foreach ($relativo in $arquivosObrigatorios) {
  $destino = Join-Path $raiz $relativo
  if (Test-Path -LiteralPath $destino) {
    Write-Host "Preservado: $relativo"
    continue
  }
  Copy-Item -LiteralPath (Join-Path $origemAbsoluta $relativo) -Destination $destino
  Write-Host "Copiado localmente: $relativo"
}
