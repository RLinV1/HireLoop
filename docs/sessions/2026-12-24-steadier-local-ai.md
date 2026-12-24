# 2026-12-24: the small local model stays close to the facts

- Raymond asked to improve the AI without a bigger model (`qwen3.5:2b` stays).
- Found: HireLoop sent no temperature, so Ollama used the model's own settings: temperature 1, presence penalty 1.5 (read from the `qwen3.5` package on ollama.com). The API now sends 0.2 and 0 to the stack's own Ollama only.
- Tailoring dropped results ("40%", "60 tests"). Nothing checked for it. `tailor.lost_numbers` now does, for every model, Claude included.
- The tailoring prompt said both "never add" and "you can add skill or tool that's needed from job". The second line is gone.
- An isolated review found the jobs service bypassed the setting; it now has it too.
- Left for later: a bullet whose shown wording holds a number the bank wording lacks can never be reworded (the truth rule and the numbers check pull opposite ways). It stays as it was.
- 0.2 is a judgement, not a measurement: Raymond asked for nothing to run in Docker, and Ollama runs there. **Open:** compare letters and tailoring before and after on the real model.
