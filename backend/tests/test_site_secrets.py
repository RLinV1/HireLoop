"""services/site_secrets.py: the password maker, sealing and the site key. No database."""

import base64
import os
import uuid

import pytest

from app.services import site_secrets as s

KEY = os.urandom(32)


def test_new_password_has_every_class_and_no_edge_symbol():
    for _ in range(300):
        p = s.new_password()
        assert len(p) == s.DEFAULT_LENGTH
        assert any(c.islower() for c in p) and any(c.isupper() for c in p)
        assert any(c.isdigit() for c in p) and any(c in s.SYMBOLS for c in p)
        assert p[0].isalnum() and p[-1].isalnum()
        assert set(p) <= set(s.LOWER + s.UPPER + s.DIGITS + s.SYMBOLS)


def test_new_password_fits_the_site_maxlength_but_never_under_the_floor():
    assert len(s.new_password(16)) == 16
    assert len(s.new_password(8)) == s.MIN_LENGTH
    assert len(s.new_password(500)) == s.DEFAULT_LENGTH


def test_passwords_differ():
    assert len({s.new_password() for _ in range(200)}) == 200


def test_seal_round_trip_and_binding():
    account, owner = uuid.uuid4(), uuid.uuid4()
    sealed = s.seal(KEY, "Hunter2!x", account, owner)
    assert b"Hunter2" not in sealed
    assert s.open_sealed(KEY, sealed, account, owner) == "Hunter2!x"
    with pytest.raises(s.SealBroken):
        s.open_sealed(KEY, sealed, uuid.uuid4(), owner)  # moved to another row
    with pytest.raises(s.SealBroken):
        s.open_sealed(KEY, sealed, account, uuid.uuid4())  # another student
    with pytest.raises(s.SealBroken):
        s.open_sealed(os.urandom(32), sealed, account, owner)  # another key
    tampered = bytearray(sealed)
    tampered[-1] ^= 1
    with pytest.raises(s.SealBroken):
        s.open_sealed(KEY, bytes(tampered), account, owner)


def test_seal_uses_a_fresh_nonce():
    a, o = uuid.uuid4(), uuid.uuid4()
    assert s.seal(KEY, "same", a, o) != s.seal(KEY, "same", a, o)


def test_load_key_accepts_standard_and_url_base64():
    assert s.load_key(base64.b64encode(KEY).decode()) == KEY
    assert s.load_key(base64.urlsafe_b64encode(KEY).decode().rstrip("=")) == KEY


@pytest.mark.parametrize("raw", [None, "", "  ", "not base64!!", base64.b64encode(b"short").decode()])
def test_load_key_refuses_a_missing_or_wrong_key(raw):
    with pytest.raises(s.KeyMissing):
        s.load_key(raw)


@pytest.mark.parametrize(
    ("url", "site"),
    [
        ("https://Acme.wd5.myworkdayjobs.com/en-US/External/login", "acme.wd5.myworkdayjobs.com"),
        ("https://careers-acme.icims.com/jobs/1/login", "careers-acme.icims.com"),
        ("http://localhost:8123/x", "localhost"),
        ("http://127.0.0.1:9/x", "127.0.0.1"),
        ("http://acme.wd5.myworkdayjobs.com/", None),
        ("javascript:alert(1)", None),
        ("file:///etc/passwd", None),
        ("", None),
    ],
)
def test_site_of(url, site):
    assert s.site_of(url) == site
