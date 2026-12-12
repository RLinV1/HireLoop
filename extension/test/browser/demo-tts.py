"""Speak the demo's narration lines to WAV files, offline, for demo.mjs.

    python demo-tts.py MODEL_DIR LINES.json OUT_DIR

MODEL_DIR holds Kokoro's kokoro-v1.0.onnx and voices-v1.0.bin (the
kokoro-onnx project's model-files-v1.0 release on GitHub); install the
`kokoro-onnx` and `soundfile` packages. LINES.json maps a line's key to its
text. Writes OUT_DIR/<key>.wav and prints {"<key>": seconds, ...}. A line
whose WAV exists with the same text is kept, so a rerun speaks only what
changed. Nothing leaves the computer.
"""
import json
import pathlib
import re
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

VOICE, SPEED = "af_heart", 1.08

# Words the voice reads wrong as written. Kokoro says "resume" as the verb
# (re-ZOOM); "résumé" gets the noun (REZ-oo-may). Captions keep the plain
# spelling: only what is spoken changes (Raymond, 2026-12-12).
SAY_AS = {r"\bresumes\b": "résumés", r"\bresume\b": "résumé", r"\bResume\b": "Résumé"}


def spoken(text: str) -> str:
    for pattern, said in SAY_AS.items():
        text = re.sub(pattern, said, text)
    return text


def main() -> None:
    model_dir, lines_file, out_dir = (pathlib.Path(a) for a in sys.argv[1:4])
    out_dir.mkdir(parents=True, exist_ok=True)
    lines = json.loads(lines_file.read_text())
    kokoro = None
    seconds = {}
    for key, text in lines.items():
        wav, said = out_dir / f"{key}.wav", out_dir / f"{key}.txt"
        if not (wav.exists() and said.exists() and said.read_text() == spoken(text)):
            kokoro = kokoro or Kokoro(str(model_dir / "kokoro-v1.0.onnx"), str(model_dir / "voices-v1.0.bin"))
            samples, rate = kokoro.create(spoken(text), voice=VOICE, speed=SPEED, lang="en-us")
            sf.write(wav, samples, rate)
            said.write_text(spoken(text))
        info = sf.info(wav)
        seconds[key] = info.frames / info.samplerate
    print(json.dumps(seconds))


if __name__ == "__main__":
    main()
