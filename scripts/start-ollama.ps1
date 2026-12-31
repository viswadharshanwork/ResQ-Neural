# Foreground, portable server. Never downloads, installs or changes the user's profile.
param([string]$Root=(Join-Path (Split-Path (Split-Path $PSScriptRoot)) 'ResQ-Local-Models'))
$ErrorActionPreference = 'Stop'
$exe = Join-Path $Root 'ollama-0.40.26\ollama.exe'
$store = Join-Path $Root 'models'
if (!(Test-Path -LiteralPath $exe -PathType Leaf) -or !(Test-Path -LiteralPath $store -PathType Container)) {
  throw 'Expected the existing portable install and model store. See AI_SETUP.md.'
}
$listener = Get-NetTCPConnection -State Listen -LocalPort 11434 -ErrorAction SilentlyContinue
if ($listener) {
  if ($listener | Where-Object LocalAddress -ne '127.0.0.1') {
    throw 'Port 11434 already has a different binding. No changes made.'
  }
  $tags = Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 5 -MaximumRedirection 0
  if ($tags.models.name -contains 'qwen3:4b') {
    Write-Output 'Local service already has qwen3:4b.'
    return
  }
  throw 'A different service is using the local port. No changes made.'
}
$env:OLLAMA_HOST = '127.0.0.1:11434'
$env:OLLAMA_MODELS = $store
$env:OLLAMA_NO_CLOUD = '1'
$env:OLLAMA_NUM_PARALLEL = '1'
$env:OLLAMA_CONTEXT_LENGTH = '4096'
& $exe serve
exit $LASTEXITCODE
