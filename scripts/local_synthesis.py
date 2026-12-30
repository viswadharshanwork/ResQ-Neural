"""Synchronous offline speech for the single-request voice helper."""
import ctypes as c
import io
from pathlib import Path
import wave
import espeakng_loader as es

synth = c.CDLL(es.get_library_path())
rate = synth.espeak_Initialize(2, 0, str(Path(es.get_data_path()).parent).encode(), 0x8000)
if rate <= 0:
    raise RuntimeError("eSpeak initialization failed")
chunks = []


@c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
def capture(wav, n, _events):
    if wav and n:
        chunks.append(c.string_at(wav, n * 2))
    return 0


synth.espeak_SetSynthCallback(capture)


def render(lang, text, speed=135):
    chunks.clear()
    if synth.espeak_SetVoiceByName(lang.encode()):
        raise RuntimeError("Voice unavailable: " + lang)
    synth.espeak_SetParameter(1, speed, 0)
    raw = text.encode("utf8")
    if synth.espeak_Synth(raw, c.c_size_t(len(raw)+1), 0, 1, 0, 1, None, None):
        raise RuntimeError("Synthesis failed")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as f:
        f.setparams((1, 2, rate, 0, "NONE", ""))
        f.writeframes(b"".join(chunks) + bytes(rate))
    return buf.getvalue()
