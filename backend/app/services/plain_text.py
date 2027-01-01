import re

_SPACES = str.maketrans({
    **dict.fromkeys([0x00A0, 0x1680, *range(0x2000, 0x200B), 0x202F, 0x205F, 0x3000], " "),
    0x2028: "\n", 0x2029: "\n",
})
_EMOJI = "\u00a9\u00ae\u2122\u2190-\u27bf\u2b00-\u2bff\u3030\u303d\u3297\u3299\U0001f000-\U0001faff"
_JOINED_SCRIPTS = "\u0600-\u08ff\u0900-\u0dff\u0f00-\u109f\u1780-\u17ff\u1800-\u18af"
_IDEOGRAPHS = "\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\U00020000-\U000323af"
_NEEDED = "|".join([
    "\U0001f3f4[\U000e0061-\U000e007a\U000e0030-\U000e0039]{1,6}\U000e007f",
    f"(?<=[{_EMOJI}])[\ufe0e\ufe0f]",
    "(?<=[0-9#*])\ufe0f(?=\u20e3)",
    f"(?<=[{_EMOJI}\ufe0f])\u200d(?=[{_EMOJI}])",
    f"(?<=[{_JOINED_SCRIPTS}])[\u200c\u200d](?=[{_JOINED_SCRIPTS}])",
    f"(?<=[{_IDEOGRAPHS}])[\ufe00-\ufe0d\U000e0100-\U000e01ef]",
])
_HIDDEN = (
    "[\u00ad\u034f\u180e\u200b-\u200d\u202a-\u202e\u2060-\u2064\u206a-\u206f\ufe00-\ufe0f\ufeff\ufff9-\ufffb"
    "\ue000-\uf8ff\U000e0001-\U000e007f\U000e0100-\U000e01ef\U000f0000-\U0010fffd]"
)
_CARRIERS = re.compile(f"({_NEEDED})|{_HIDDEN}")

_TYPED = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'",
    "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"', "\u2026": "...",
})
_PUNCTUATION = [
    (re.compile(r"(?<!\w)\*\*(?=\S)([^*\n]+)(?<=\S)\*\*(?!\w)"), r"\1"),
    (re.compile(r"^([ \t]{0,8})[–—][ \t]{1,3}", re.MULTILINE), r"\1- "),
    (re.compile(r"(?<=\d)[–—](?=\d)"), "-"),
    (re.compile(r"(?<=\d)[ \t][–—][ \t]"), " - "),
    (re.compile(r"[ \t]{0,3}—+[ \t]{0,3}$", re.MULTILINE), ""),
    (re.compile(r"(?<=[.!?,;:])[ \t]{0,3}—+[ \t]{0,3}"), " "),
    (re.compile(r"[ \t]{0,3}—+[ \t]{0,3}|[ \t]–[ \t]"), ", "),
    (re.compile("–"), "-"),
]


def visible(text: str) -> str:
    return _CARRIERS.sub(lambda m: m[1] or "", text).translate(_SPACES)


def plain(text: str) -> str:
    text = visible(text).translate(_TYPED)
    for found, typed in _PUNCTUATION:
        text = found.sub(typed, text)
    return text.strip()
