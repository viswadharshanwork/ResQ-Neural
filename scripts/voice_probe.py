"""Local diagnostic. Generate fictional clips in memory and compare one change at a time."""
import json
import re
import time
import unicodedata
from pathlib import Path
from statistics import mean

from local_synthesis import render
from voice_eval import cases
from voice_server import WhisperModel, decode, transcribe


def split(s, characters):
    words = re.sub(r"[.,!?।]", "", unicodedata.normalize("NFC", s.lower())).split()
    return list("".join(words)) if characters else words


def distance(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a):
        row = [i+1]
        for j, y in enumerate(b):
            row.append(min(row[-1]+1, d[j+1]+1, d[j]+(x != y)))
        d = row
    return d[-1]


def evaluate(model, text, lang, mode, blob):
    if mode in {"auto", "fixed", "slower"}:
        data = transcribe(model, blob, "auto" if mode == "auto" else lang)
    else:
        start = time.perf_counter()
        audio = decode(blob)
        segments, info = model.transcribe(
            audio, language=lang, beam_size=3, condition_on_previous_text=False,
            vad_filter=mode != "no_vad", vad_parameters={"min_silence_duration_ms": 550},
            initial_prompt="இது ஒரு தமிழ் உரையாடல்." if mode == "prompt" else None,
        )
        transcript = " ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.7)
        data = {"text": transcript, "language": info.language, "seconds": len(audio) / 16000,
                "ms": round(1000 * (time.perf_counter() - start), 1)}
    for key, chars in [("wer", False), ("cer", True)]:
        ref = split(text, chars)
        data[key] = round(distance(ref, split(data["text"], chars)) / len(ref), 4)
    return dict(data, reference=text, voice=lang, mode=mode)


if __name__ == "__main__":
    model = WhisperModel("base", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4)
    samples = cases + [
        ("ta", "சாலையில் இரண்டு வாகனங்கள் மோதின. மூன்று பேர் காயம் அடைந்தனர்."),
        ("ta", "கடையில் தீப்பிடித்துள்ளது. நான்கு பேர் வெளியே வந்தனர்."),
        ("ta", "பேருந்து நிலையத்தில் ஒருவர் மயங்கி விழுந்தார்."),
        ("ta", "இரண்டு பேருக்கு மருத்துவ உதவி தேவைப்படுகிறது."),
    ]
    rows = []
    for i, (lang, text) in enumerate(samples):
        modes = ["auto", "fixed", "no_vad", "slower", "prompt"] if lang == "ta" else ["auto", "fixed"]
        reference = render(lang, text)
        for mode in modes:
            blob = render(lang, text, 105) if mode == "slower" else reference
            rows.append(evaluate(model, text, lang, mode, blob))
        print(f"Generated and decoded sample {i+1}/{len(samples)}", flush=True)
    aggregates = []
    for key in sorted({(r["voice"], r["mode"]) for r in rows}):
        selected = [r for r in rows if (r["voice"], r["mode"]) == key]
        metrics = {k: round(mean(r[k] for r in selected), 4) for k in ["wer", "cer", "ms"]}
        aggregates.append(dict(voice=key[0], mode=key[1], n=len(selected), **metrics))
    print(aggregates)
    Path("tests/voice-probe.json").write_text(
        json.dumps({"aggregate": aggregates, "samples": rows}, indent=2, ensure_ascii=False)+"\n",
        encoding="utf8", newline="\n")
