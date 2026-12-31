param(
  [Parameter(Mandatory)]
  [ValidateSet("development","holdout")]
  [string]$Run,
  [string]$Root=(Join-Path (Split-Path (Split-Path $PSScriptRoot)) 'ResQ-Local-Models')
)
# Run at the repository root. Only the explicitly selected local tag is queried.
$ErrorActionPreference = "Stop"
$previous = $env:RESQ_LIVE_RUN
$logPath = Join-Path (Get-Location) ".research"
New-Item -ItemType Directory -Force -Path $logPath | Out-Null
$outFile = Join-Path $logPath "qwen-$Run.log"
$errFile = Join-Path $logPath "qwen-$Run-error.log"
$watch = [System.Diagnostics.Stopwatch]::StartNew()
function Measure-ResQResources {
  $processes = @(Get-Process -Name ollama,ollama_llama_server,llama-server -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq (Join-Path $Root 'ollama-0.40.26\ollama.exe') })
  $mib = 1MB
  $gpu = (& nvidia-smi --id=0 --query-gpu=memory.used,utilization.gpu --format=csv,noheader,nounits) -split ','
  if($LASTEXITCODE -ne 0 -or $gpu.Count -ne 2){throw "NVIDIA resource counters unavailable"}
  [ordered]@{
    elapsedMs = $watch.ElapsedMilliseconds
    processes = $processes.Count
    workingSetMiB = [math]::Round(($processes | Measure-Object WorkingSet64 -Sum).Sum / $mib,1)
    privateMiB = [math]::Round(($processes | Measure-Object PrivateMemorySize64 -Sum).Sum / $mib,1)
    deviceUsedMiB = [int]$gpu[0]
    deviceUtilPercent = [int]$gpu[1]
  }
}
try {
  $env:RESQ_LIVE_RUN = $Run
  $samples = [System.Collections.Generic.List[object]]::new()
  $samples.Add((Measure-ResQResources))
  if (!$samples[0].processes){throw "Start the loopback Ollama service first."}
  $test = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList "node_modules/vitest/vitest.mjs","run","tests/local-model.test.ts" -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru
  while (!$test.WaitForExit(500)) {
    $samples.Add((Measure-ResQResources))
  }
  $samples.Add((Measure-ResQResources))
  Get-Content -LiteralPath $outFile -Tail 15
  if($test.ExitCode -ne 0){
    Get-Content -LiteralPath $errFile -Tail 18
    throw "Live test failed"
  }
  if (!(($samples | ForEach-Object { $_.processes }) -contains 2)) {
    throw "Cannot verify both the Ollama service and its inference process"
  }
  $json = ConvertTo-Json -InputObject $samples -Depth 5
  [System.IO.File]::WriteAllText((Join-Path (Get-Location) "tests/qwen-$Run-memory.json"),($json.Replace("`r","")+"`n"))
  $samples | ForEach-Object {[pscustomobject]$_} | Measure-Object workingSetMiB,privateMiB,deviceUsedMiB,deviceUtilPercent -Maximum | Format-Table Property,Maximum
} finally {
  $env:RESQ_LIVE_RUN = $previous
}
