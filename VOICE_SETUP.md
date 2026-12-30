# Voice locally

Start with **Typing only**. Audio input begins only after **Record**. Use made-up reports and locations. Never provide real medical or personal details. Existing typed workflows need no Python process.

## Local Whisper

1. Run the app on http://127.0.0.1:5173 or http://127.0.0.1:4173. Open a separate terminal in the repository. If the local helper is already running, skip the startup command.

```powershell
pwsh -NoProfile -File scripts/voice-local.ps1
```

2. Wait for the ready message. Open **New incident**, select **Local Whisper** and choose English, Tamil or Auto. Select **Record**, grant permission if desired and press **Stop**. Recording ends automatically after 45 seconds. Check and edit the transcript before analysis. If recognition fails, type instead. **Use typed Tamil** for dependable review of the synthetic examples. Neither forced nor automatic Tamil was reliable in [the speech evaluation](AI_EVALUATION.md).
3. **Cancel request**, clearing the session or closing the console stops media tracks and cancels client requests. A submitted recognition job can finish locally after cancellation. The server retains no recording files. Stop a foreground helper with Ctrl+C.

The optional Windows launcher reuses this machine's Python 3.13 and existing uv package cache in a child process. It sets offline mode and disables Python bytecode writes. It does not install or fetch anything. This cache can be cleaned or changed by other software. Use only a trusted cache. If unavailable, use a dedicated environment with the tested packages and an existing local Base snapshot. Run `python scripts/voice_server.py` there. No execution policy or security changes are necessary.

Tested packages include faster-whisper 1.2.1, CTranslate2 4.7.1, av 16.1.0, numpy 2.2.6, onnxruntime 1.23.2 and espeakng-loader 0.2.4. Evaluation also uses psutil 7.2.2. Multilingual [Whisper Base](https://huggingface.co/Systran/faster-whisper-base) was already cached at revision ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66. The server uses four CPU threads with int8 and runs on 127.0.0.1:8765. It accepts only the app's local HTTP origins on ports 4173 and 5173 with the expected host and language header. The two POST paths accept short audio or bounded speech text. This is a single-user local helper. Keep it private. The browser origin check provides no authentication against other local programs.

## Explicit browser alternative

**Browser · may be online** is an alternative recording mode. The browser can transmit audio to its provider. It requires consent each time and is never selected automatically after Whisper fails. Choose Tamil explicitly for the first Tamil utterance. Auto starts browser recognition in Indian English unless Tamil context exists. Recognition results may update incrementally. In the tested Chrome profile English on-device language packs were downloadable and the Tamil pack was unavailable. No browser pack was installed and no audio was sent for network recognition. See [browser on-device recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally).

## Spoken output

Enable **Local speech output** and use **Question**, **Summary** or **Stop speech**. Settings provides separate English and Tamil selectors and a 0.6–1.5× playback rate. Only browser voices marked local are listed. Chrome reported five English Microsoft voices and no Tamil browser voice. With the helper running, select **eSpeak NG · local helper** to synthesize English or Tamil locally. This is optional synthetic playback. Pronunciation, including place names, may be inaccurate. No voice autoplays.

## Reproduction

```powershell
pwsh -NoProfile -File scripts/voice-local.ps1 -Evaluate
$env:RESQ_URL = 'http://127.0.0.1:4173'
node scripts/voice-browser.mjs
```

The first command regenerates four fictional samples in memory, writes test results and saves one synthetic WAV under ignored .research for the browser. The second test requires the helper and preview. It uses Chrome's fake capture device, validates the English transcript, starts both local eSpeak voices and checks rejection of an unrelated origin. These tests do not use a person's microphone. Real microphone permissions, speaker sound and natural speech quality need separate human verification.
