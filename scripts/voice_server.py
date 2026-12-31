"""Optional offline CPU transcription for synthetic recordings only."""
import io
import json
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import av
import numpy as np
from faster_whisper import WhisperModel

ORIGINS = {f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (4173, 5173)}
LANGUAGES = {"en", "ta", "auto"}


def decode(blob):
    samples = []
    size = 0
    with av.open(io.BytesIO(blob), options={"protocol_whitelist": "pipe"}) as source:
        if source.format.name not in {"matroska,webm", "wav", "ogg", "mov,mp4,m4a,3gp,3g2,mj2"}:
            raise ValueError("Unsupported recording")
        resample = av.AudioResampler(format="flt", layout="mono", rate=16000)
        for frame in source.decode(audio=0):
            for part in resample.resample(frame):
                size += part.samples
                if size > 16000 * 47:
                    raise ValueError("Recording too long")
                samples.append(part.to_ndarray().reshape(-1))
    return np.concatenate(samples) if samples else np.empty(0)


def transcribe(model, blob, language):
    start = time.perf_counter()
    audio = decode(blob)
    text, detected = "", None
    if len(audio) >= 3200 and np.max(np.abs(audio)) > 0.004:
        segments, info = model.transcribe(
            audio, language=None if language == "auto" else language,
            beam_size=3, condition_on_previous_text=False, vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 550},
        )
        detected = info.language
        text = " ".join(segment.text.strip() for segment in segments if segment.no_speech_prob < 0.7)
    return {"text": text, "language": detected, "seconds": len(audio) / 16000,
            "ms": round((time.perf_counter() - start) * 1000, 1)}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def allowed(self):
        return (self.path in {"/transcribe", "/speak"} and self.headers.get("Host") == "127.0.0.1:8765"
                and self.headers.get("Origin") in ORIGINS)

    def reply(self, status, data):
        self.send_response(status)
        self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-ResQ-Language")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "audio/wav" if isinstance(data, bytes) else "application/json")
        self.end_headers()
        self.wfile.write(data if isinstance(data, bytes) else json.dumps(data).encode())

    def do_OPTIONS(self):
        if self.allowed():
            self.reply(200, {})
        else:
            self.send_error(403)

    def do_POST(self):
        if not self.allowed():
            return self.send_error(403)
        try:
            length = int(self.headers.get("Content-Length", 0))
            language = self.headers.get("X-ResQ-Language")
            if not 0 < length <= 4000000 or language not in LANGUAGES or self.headers.get("Content-Type") != "application/octet-stream":
                return self.reply(400, {})
            self.connection.settimeout(10)
            if self.path == "/speak":
                if length > 1600 or language not in {"en", "ta"}:
                    return self.reply(400, {})
                from local_synthesis import render
                text = self.rfile.read(length).decode("utf8").strip()
                if not 0 < len(text) <= 350 or any(c in text for c in ("<", ">", "[[", "\x00")):
                    return self.reply(400, {})
                data = render(language, text)
            else:
                data = transcribe(self.server.model, self.rfile.read(length), language)
        except Exception:
            return self.reply(422, {})
        self.reply(200, data)


if __name__ == "__main__":
    # Avoid duplicate listeners on Windows, where SO_REUSEADDR may share the port.
    HTTPServer.allow_reuse_address = False
    server = HTTPServer(("127.0.0.1", 8765), Handler)
    server.model = WhisperModel("base", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4)
    print("Whisper Base ready at 127.0.0.1:8765", flush=True)
    server.serve_forever()
