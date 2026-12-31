# Local AI setup for ResQ Neural

The default uses offline rules. The simulation, review console and benchmarks need only the static build. Public origins disable local model discovery and local Whisper. Use synthetic examples throughout.

## Test environment

Local GPU inference using a quantized Qwen3 4B model. See the evaluation for results.

## Candidate comparison

| Candidate | Published package | Trade-off |
|---|---:|---|
| [Qwen3 4B](https://ollama.com/library/qwen3:4b) | 2.5 GB, Q4_K_M | Installed and evaluated locally. [Apache 2.0 model card](https://huggingface.co/Qwen/Qwen3-4B). |
| [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) | 1.4 GB | Smaller alternative if memory pressure or latency is high. Apache 2.0. |
| [Gemma 3 4B](https://ollama.com/library/gemma3:4b) | 3.4 GB, Q4_K_M | Alternative multilingual candidate with less VRAM headroom. Check [Gemma terms](https://ai.google.dev/gemma/terms) before redistribution. |

Only Qwen3 4B was downloaded. See [local measurements](AI_EVALUATION.md) for memory use and language scores. Other rows are catalog comparisons.

## Reuse this installation

The [official Windows portable archive v0.40.26](https://github.com/ollama/ollama/releases/tag/v0.40.26) was verified against the release SHA-256 before extraction. The 1,812,044,673-byte ZIP and its unpacked runtime are in `ResQ-Local-Models` alongside the project directory. Supply `-Root` to the launcher or measurement script for another installation path. The ZIP digest is `29af00634c3e9122d0c48bc4973b96b5a1fd62ce359b0a25043c36c522bfc891`. The local store under `models` holds the 2,497,293,931-byte `qwen3:4b` tag with digest `359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7`. These downloads total 4.309 GB before extraction. All binaries and weights stay outside Git and the served site.

1. From the repository root in PowerShell, run the [portable launcher](scripts/start-ollama.ps1). It reuses an existing loopback listener with the tag or starts the installed executable in the foreground. It does not download files or register a startup service. Keep that terminal open. Use Ctrl+C to stop a foreground instance.

```powershell
pwsh -NoProfile -File scripts/start-ollama.ps1
```

2. In another terminal, check the installed tag. Start the app if needed.

```powershell
& '..\ResQ-Local-Models\ollama-0.40.26\ollama.exe' list
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1
```

3. Open the app on 127.0.0.1. In **Settings**, enable **Local Ollama for new reports**, click **Test connection**, select **qwen3:4b**, choose **120 s** for first use and keep fallback enabled. Discovery verifies service reachability only. The initial setup had two 60 s timeouts. A later reload took about 6.2 s. If the console shows fallback, review the reason and retry once the model is ready. Test a new report and check the review status and the AI Agents intake history after confirmation.
4. If the browser blocks access, use the standard loopback launch or offline mode. A missing tag, timeout, invalid output or rejected evidence displays the failure. Disable fallback to require a successful response before continuing, or switch explicitly to offline rules. Cancel stops the pending browser request. The model server may take time to release resources.

The launcher limits the server process to `127.0.0.1:11434`, disables cloud features with `OLLAMA_NO_CLOUD=1` and uses one parallel request and a 4,096-token context. The adapter requests zero temperature, seed 42, thinking disabled and up to 200 generated tokens. Local inference needs no API key, paid service or network connection to a model provider. Avoid exposing the service to the LAN or using real caller data.

The adapter uses the official [model list](https://docs.ollama.com/api/tags) and [structured output](https://docs.ollama.com/capabilities/structured-outputs) interfaces. It sends one synthetic turn and the place vocabulary per request. Conversation merging and clarification wording run locally. A real model result is identified only after response validation.
