"""
The stack's Ollama gives a model room for the longest prompt and reply an AI
feature sends. Ollama's own default is 4,096 tokens below 24 GB of graphics
memory; on 2026-12-12 a 7,000-character resume's reading ran past it on
qwen3.5:4b, its reply was cut off and the rules read the resume instead.
"""

import re
from pathlib import Path

from app.services import bank_import, tailor

COMPOSE = Path(__file__).parents[2] / "selfhost" / "docker-compose.yml"


def _context_length() -> int:
    service = COMPOSE.read_text().split("\n  ollama:\n", 1)[1].split("\n\n", 1)[0]
    found = re.search(r"OLLAMA_CONTEXT_LENGTH: \$\{OLLAMA_CONTEXT_LENGTH:-(\d+)\}", service)
    assert found, "the ollama service sets no OLLAMA_CONTEXT_LENGTH default"
    return int(found[1])


def test_the_stacks_ollama_fits_a_tailor_run():
    assert _context_length() >= tailor.PROMPT_TOKENS + tailor.REPLY_TOKENS


def test_the_stacks_ollama_fits_the_longest_resume_reading():
    # The prompt, the most text a reading sends, and a reply about as long as
    # that text (it copies every line), at four characters a token.
    longest = len(bank_import.MODEL_PROMPT) + 2 * bank_import.MAX_RESUME_CHARS
    assert _context_length() >= longest / tailor.CHARS_PER_TOKEN
