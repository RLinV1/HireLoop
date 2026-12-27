import re

from zxcvbn import zxcvbn

TOO_EASY = (
    "That password is too easy to guess. Use a few random words, or a longer mix of letters, "
    "numbers and symbols, without your name or email."
)
STRONG_SCORE = 3
CHECKED_CHARACTERS = 72


def is_strong(password: str, email: str, full_name: str | None) -> bool:
    personal = re.findall(r"[^\W_]{3,}", f"hireloop {email.partition('@')[0]} {full_name or ''}")
    own_part = password[:CHECKED_CHARACTERS]
    for word in sorted(personal, key=len, reverse=True):
        own_part = re.sub(re.escape(word), "", own_part, flags=re.IGNORECASE)
    return bool(own_part) and zxcvbn(own_part)["score"] >= STRONG_SCORE
