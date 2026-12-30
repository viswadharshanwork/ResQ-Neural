param([switch]$Evaluate,[switch]$Probe)
$ErrorActionPreference="Stop"
$env:HF_HUB_OFFLINE='1'
$env:HF_HUB_DISABLE_TELEMETRY='1'
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONUTF8='1'
$archive="$env:LOCALAPPDATA\uv\cache\archive-v0"
$env:PYTHONPATH=(Get-ChildItem -Path "$archive\*\*.dist-info" -Directory | Where-Object Name -Match '^(faster_whisper|ctranslate2|av|numpy|tokenizers|huggingface_hub|onnxruntime|espeakng_loader|psutil|tqdm|pyyaml|filelock|fsspec|packaging|httpx|httpcore|typing_extensions|anyio|certifi|idna|h11|sniffio|colorama|flatbuffers|protobuf|sympy|mpmath|coloredlogs|humanfriendly|requests|urllib3|charset_normalizer|click|typer|shellingham|rich|markdown_it_py|mdurl|pygments|annotated_doc|setuptools)-' | ForEach-Object Parent | ForEach-Object FullName) -join ';'
$python="$HOME\.local\bin\python3.13.exe"

if (!(Test-Path -LiteralPath $python)) { throw "Python 3.13 missing. See VOICE_SETUP.md." }
if($Probe){ & $python -B "$PSScriptRoot/voice_probe.py" }
elseif($Evaluate){ & $python -B "$PSScriptRoot/voice_eval.py" }
else { & $python -B "$PSScriptRoot/voice_server.py" }
exit $LASTEXITCODE
