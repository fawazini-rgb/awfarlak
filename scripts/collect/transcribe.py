"""Speech in a store's Instagram reel -> text, so prices said aloud are read too (Fawaz 2026-12-23).
Runs on the GitHub runner with the open faster-whisper model (no API cost). Usage: transcribe.py <audio file>.
Prints the text, or nothing if speech can't be read."""
import os, sys

try:
    from faster_whisper import WhisperModel
except ImportError as e:
    print(f"faster-whisper missing: {e}", file=sys.stderr)
    sys.exit(0)

_model = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
segments, info = _model.transcribe(sys.argv[1], language="ar", beam_size=1, vad_filter=True)
segments = list(segments)
if not segments:
    print(f"no speech found ({info.duration:.0f} s of audio)", file=sys.stderr)
print(" ".join(s.text.strip() for s in segments)[:4000])
