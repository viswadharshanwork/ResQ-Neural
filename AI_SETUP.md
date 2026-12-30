# Local AI setup for ResQ Neural

The default uses offline rules. The simulation, review console and benchmarks need only the static build. Public origins disable local model discovery and local Whisper. Use synthetic examples throughout.

## Test environment

Local GPU inference using a quantized Qwen3 4B model. See the evaluation for results.

## Candidate comparison

| Candidate | Published package | Trade-off |
|---|---:|---|
| [Qwen3 4B](https://ollama.com/library/qwen3:4b) | 2.5 GB, Q4_K_M | Preferred first trial. Fits more comfortably within sampled VRAM than the larger package. [Apache 2.0 model card](https://huggingface.co/Qwen/Qwen3-4B). |
| [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) | 1.4 GB | Smaller alternative if memory pressure or latency is high. Apache 2.0. |
| [Gemma 3 4B](https://ollama.com/library/gemma3:4b) | 3.4 GB, Q4_K_M | Alternative multilingual candidate with less VRAM headroom. Check [Gemma terms](https://ai.google.dev/gemma/terms) before redistribution. |

The sizes refer to catalog entries. Resident memory also depends on context, cache and the backend. No candidate was downloaded or measured. English, Tamil, mixed-language comprehension, JSON reliability, clarification quality, latency, RAM and VRAM use are unknown for all three. The recommendation uses memory headroom and licensing. Evaluate language quality independently with [the corpus](AI_EVALUATION.md).

The [official Windows release v0.40.26](https://github.com/ollama/ollama/releases/tag/v0.40.26) listed a 1,812,044,673-byte x64 ZIP and a 2,109,369,192-byte installer at inspection. Choose one. [Windows instructions](https://docs.ollama.com/windows) specify at least 4 GB for installation. Reserve an estimated 9–12 GB during setup for a portable copy plus one Qwen3 4B model and working space. This project includes neither. No installation or pull is performed by the app.

## After explicit approval

1. Use the official portable distribution in a private local folder outside the served project. Keep models outside the site and Git. Use D for the model store if preferred. Keep loopback binding and disable cloud functionality in the server process. Avoid wildcard origins, tunnels and firewall changes.
2. With an authorized Ollama executable on PATH, a dedicated PowerShell session can run the following. These environment settings apply to that process.

```powershell
$env:OLLAMA_HOST = '127.0.0.1:11434'
$env:OLLAMA_NO_CLOUD = '1'
$env:OLLAMA_MODELS = '..\ResQ-Local-Models'
ollama serve
```

3. Check `ollama list` in another terminal. Reuse a local tag or run `ollama pull qwen3:4b` only with download approval. A 4,096-token context, zero temperature, fixed seed 42, disabled thinking and 200 output tokens are configured by the adapter. No bundled weights, account, keys or paid service are required.
4. Open the app on 127.0.0.1. In **Settings**, enable **Local Ollama for new reports**, click **Test connection**, select a discovered model and choose the timeout and fallback policy. Discovery verifies service reachability only. Test a new report and check the review status and the AI Agents intake history after confirmation.
5. If the browser blocks access, use the standard loopback launch or offline mode. A missing tag, timeout, invalid output or rejected evidence displays the failure. Disable fallback to require a successful response before continuing, or switch explicitly to offline rules. Cancel stops the pending browser request. The model server may take time to release resources.

The adapter uses the official [model list](https://docs.ollama.com/api/tags) and [structured output](https://docs.ollama.com/capabilities/structured-outputs) interfaces. It sends one synthetic turn and the place vocabulary per request. Conversation merging and clarification wording run locally. A real model result is identified only after response validation.
