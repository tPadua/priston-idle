param(
  [string]$Recursos = $env:PRISTON_IDLE_RECURSOS,
  [ValidateRange(1024, 65535)]
  [int]$Porta = 3000,
  [switch]$SemNavegador
)

$ErrorActionPreference = 'Stop'
$configurar = Join-Path $PSScriptRoot 'configurar-recursos-locais.ps1'
$faltando = @(& $configurar -Verificar)
if ($faltando.Count) {
  if (-not $Recursos) {
    $Recursos = Read-Host 'Cole o caminho da pasta com os recursos locais autorizados do jogo'
  }
  if (-not $Recursos) {
    throw "O clone precisa dos recursos descritos no README. Caminhos ausentes:`n$($faltando -join "`n")"
  }
  & $configurar -Origem $Recursos.Trim().Trim('"')
  $faltando = @(& $configurar -Verificar)
  if ($faltando.Count) { throw "A configuração deixou recursos ausentes:`n$($faltando -join "`n")" }
}

$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) { throw 'Instale Node.js 24 ou superior e abra o jogo novamente.' }
$nodeVersion = & $node.Source --version
if ($LASTEXITCODE -ne 0 -or $nodeVersion -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 24) {
  throw 'O jogo precisa de Node.js 24 ou superior.'
}

$listen = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Porta)
try { $listen.Start() }
catch { throw "Porta $Porta indisponível. Feche o servidor que usa a porta ou execute abrir-jogo.cmd -Porta 3001." }
finally { $listen.Stop() }

$browserJob = $null
$serverExit = 0
Push-Location -LiteralPath (Join-Path $PSScriptRoot 'idle-web')
try {
  $sha256 = [Security.Cryptography.SHA256]::Create()
  try {
    $lockBytes = [IO.File]::ReadAllBytes((Join-Path (Get-Location) 'package-lock.json'))
    $lockHash = [BitConverter]::ToString($sha256.ComputeHash($lockBytes))
  } finally { $sha256.Dispose() }
  $installedLock = 'node_modules/.priston-package-lock'
  if (-not (Test-Path -LiteralPath 'node_modules/next/dist/bin/next') -or
      -not (Test-Path -LiteralPath $installedLock) -or
      (Get-Content -LiteralPath $installedLock -Raw).Trim() -ne $lockHash) {
    Write-Host 'Instalando as dependências do jogo...'
    & $npm.Source ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci falhou (código $LASTEXITCODE)." }
    Set-Content -LiteralPath $installedLock -Value $lockHash -Encoding ASCII
  }

  $env:PRISTON_RUNTIME_V2_PLAYER = '1'
  $env:PWEB_ASSET_ROOT = Join-Path (Get-Location) '.pweb-stage-assets'
  $url = "http://127.0.0.1:$Porta/playable-v02"
  Write-Host "Priston Idle em $url. Use Ctrl+C para encerrar."
  if (-not $SemNavegador) {
    $browserJob = Start-Job -ArgumentList $url -ScriptBlock {
      param($Endereco)
      $limite = [DateTime]::UtcNow.AddMinutes(2)
      while ([DateTime]::UtcNow -lt $limite) {
        try {
          $resposta = Invoke-WebRequest -Uri $Endereco -UseBasicParsing -TimeoutSec 15
          if ($resposta.StatusCode -eq 200) {
            Start-Process $Endereco
            return
          }
        } catch { Start-Sleep -Seconds 1 }
      }
    }
  }
  & $npm.Source run dev -- --webpack -H 127.0.0.1 -p $Porta
  $serverExit = $LASTEXITCODE
} finally {
  if ($browserJob) { Remove-Job -Job $browserJob -Force }
  Pop-Location
}
exit $serverExit
