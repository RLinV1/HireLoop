"""
Passwords for hiring systems' sites (models/site_accounts.py): made here,
sealed here, and opened only for their owner.

Sealing: AES-256-GCM under SITE_ACCOUNTS_KEY (32 random bytes, base64,
written by selfhost/supabase/generate-keys.sh). The associated data is the
row's id and owner, so a sealed value moved to another row or student does
not open. Losing the key loses every saved password: generate-keys.sh never
replaces one already in .env, and the key must be backed up with the
database.

Nothing here logs a password, and no exception carries one.
"""

import base64
import binascii
import os
import secrets
import string
import uuid
from urllib.parse import urlsplit

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

KEY_VERSION = 1
NONCE_BYTES = 12

# Symbols nearly every hiring system accepts. Left out: quotes, <, >, &,
# backslash, space and others some sites refuse or mangle.
SYMBOLS = "!@#$%*-_+=?"
LOWER = string.ascii_lowercase
UPPER = string.ascii_uppercase
DIGITS = string.digits
DEFAULT_LENGTH = 20
# Sites that cap a password below this length can't get one from here.
MIN_LENGTH = 12


class KeyMissing(Exception):
    """SITE_ACCOUNTS_KEY is unset or isn't 32 bytes of base64."""


class SealBroken(Exception):
    """A sealed password didn't open: another key, or the row was altered."""


def load_key(raw: str | None) -> bytes:
    if not raw or not raw.strip():
        raise KeyMissing()
    text = raw.strip()
    padded = text + "=" * (-len(text) % 4)
    try:
        if "-" in text or "_" in text:
            key = base64.urlsafe_b64decode(padded)
        else:
            key = base64.b64decode(padded, validate=True)
    except (binascii.Error, ValueError):
        raise KeyMissing() from None
    if len(key) != 32 or len(set(key)) < 8:
        # Wrong size, or an obviously weak key (all zeros, a repeated byte).
        raise KeyMissing()
    return key


def _aad(account_id: uuid.UUID, applicant_id: uuid.UUID) -> bytes:
    return f"site-account:v{KEY_VERSION}:{account_id}:{applicant_id}".encode()


def seal(key: bytes, password: str, account_id: uuid.UUID, applicant_id: uuid.UUID) -> bytes:
    nonce = os.urandom(NONCE_BYTES)
    return nonce + AESGCM(key).encrypt(nonce, password.encode("utf-8"), _aad(account_id, applicant_id))


def open_sealed(key: bytes, sealed: bytes, account_id: uuid.UUID, applicant_id: uuid.UUID) -> str:
    try:
        nonce, body = bytes(sealed[:NONCE_BYTES]), bytes(sealed[NONCE_BYTES:])
        return AESGCM(key).decrypt(nonce, body, _aad(account_id, applicant_id)).decode("utf-8")
    except (InvalidTag, ValueError, UnicodeDecodeError):
        raise SealBroken() from None


def new_password(max_length: int | None = None) -> str:
    """A random password with a lower and upper case letter, a digit and a
    symbol (what Workday, iCIMS, Taleo and SuccessFactors ask for), never
    starting or ending with a symbol, DEFAULT_LENGTH long or the site's
    maximum when that is shorter (never under MIN_LENGTH)."""
    length = DEFAULT_LENGTH if not max_length else max(MIN_LENGTH, min(DEFAULT_LENGTH, max_length))
    alphabet = LOWER + UPPER + DIGITS + SYMBOLS
    alnum = LOWER + UPPER + DIGITS
    while True:
        chars = [secrets.choice(alnum)] + [secrets.choice(alphabet) for _ in range(length - 2)] + [secrets.choice(alnum)]
        word = "".join(chars)
        if (
            any(c in LOWER for c in word)
            and any(c in UPPER for c in word)
            and any(c in DIGITS for c in word)
            and any(c in SYMBOLS for c in word)
        ):
            return word


def site_of(url: str) -> str | None:
    """The host an account belongs to, lower case, from a page's address:
    https only (http for this computer, for tests). None for anything else."""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    host = (parts.hostname or "").lower().rstrip(".")
    if not host or len(host) > 253:
        return None
    if parts.scheme == "https":
        return host
    if parts.scheme == "http" and (host in {"localhost", "127.0.0.1"} or host.endswith(".localhost")):
        return host
    return None


def clean_sign_in_url(url: str) -> str:
    """The page address to keep: scheme://host[:port]/path, at most 2000
    characters. Query, fragment and user:pass@ are dropped: they can carry
    tokens and are stored unsealed. Only a web address (http or https) is
    kept: the Passwords page prints it as a link."""
    try:
        parts = urlsplit(url.strip())
        host = parts.hostname or ""
        port = parts.port
    except ValueError:
        return ""
    if parts.scheme not in ("http", "https") or not host:
        return ""
    if ":" in host:
        host = f"[{host}]"
    netloc = f"{host}:{port}" if port else host
    return f"{parts.scheme}://{netloc}{parts.path}"[:2000]
