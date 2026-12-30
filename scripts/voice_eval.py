"""Exercise the real voice service decoder with generated, non-personal samples."""
import json
from pathlib import Path
import re

from local_synthesis import render
import psutil
from voice_server import WhisperModel, transcribe

def error_rate(a, b):
    def normalize(s):
        return re.sub(r"[.,!?।]", "", s.lower()).split()
    a, b = normalize(a), normalize(b)
    d = list(range(len(b)+1))
    for i, x in enumerate(a):
        row = [i+1]
        for j, y in enumerate(b):
            row.append(min(row[-1]+1, d[j+1]+1, d[j]+(x != y)))
        d = row
    return round(d[-1] / len(a), 4)


cases = [
    ("en", "There is a car accident near Union Square. Two people are injured."),
    ("en", "A fire at Civic Center. Three people need help."),
    ("ta", "ஒருவர் கீழே விழுந்தார். ஆம்புலன்ஸ் வேண்டும்."),
    ("ta", "வாகன விபத்து நடந்தது. இரண்டு பேர் காயம் அடைந்தனர்."),
]
if __name__ == "__main__":
    process = psutil.Process()
    baseline = process.memory_info().rss
    model = WhisperModel("base", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4)
    results = []
    for lang, text in cases:
        audio = render(lang, text)
        if not results:
            Path(".research").mkdir(exist_ok=True)
            Path(".research/call.wav").write_bytes(audio)
        for mode in [lang, "auto"]:
            data = transcribe(model, audio, mode)
            record = dict(data, expected=text, expected_language=lang, mode=mode, wer=error_rate(text, data["text"]))
            print(record, flush=True)
            results.append(record)
    memory = process.memory_info()
    Path("tests/voice-results.json").write_text(json.dumps({
        "engine": "faster-whisper base CPU int8, four threads, synthetic eSpeak NG 135 wpm",
        "initialRSS": baseline, "finalRSS": memory.rss, "peakWorkingSet": getattr(memory, "peak_wset", None),
        "results":results}, ensure_ascii=False, indent=2)+"\n",encoding="utf8", newline="\n")
