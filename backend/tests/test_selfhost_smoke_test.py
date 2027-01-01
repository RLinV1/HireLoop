"""
selfhost/smoke_test.py with its HTTP calls faked: the throwaway user is
deleted through the Supabase admin API when sign-in fails, the service key
is never printed, and --require-email-confirm fails a stack that signs a new
user in before the emailed link is opened.

Standard library only, so it also runs without the backend's venv:
`uvx pytest --noconftest -p no:cacheprovider tests/test_selfhost_smoke_test.py`
from backend/.
"""

import importlib.util
import json
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "selfhost" / "smoke_test.py"
API, WEB, SB, MAIL = "http://api.test", "http://web.test", "http://sb.test", "http://mail.test"
USER_ID = "7b0f0e4e-52a4-4c1e-9d43-3f1b2c8e6a11"
SERVICE = "service-key-that-must-never-print"


def _load():
    spec = importlib.util.spec_from_file_location("hireloop_smoke_test", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class FakeStack:
    """Answers the smoke test's calls. signs_in_at_once: the password works
    before the email is confirmed (AUTH_AUTOCONFIRM on). sign_in_works: it
    works after the emailed link."""

    def __init__(self, signs_in_at_once=False, sign_in_works=True):
        self.signs_in_at_once = signs_in_at_once
        self.sign_in_works = sign_in_works
        self.confirmed = False
        self.email = None
        self.calls = []

    def __call__(self, method, url, body=None, headers=None, form=False):
        self.calls.append((method, url, dict(headers or {})))
        if method == "POST" and url == API + "/auth/signup":
            self.email = body["email"]
            return 201, {"id": USER_ID}
        if method == "POST" and url.startswith(SB + "/auth/v1/token"):
            if self.signs_in_at_once or (self.confirmed and self.sign_in_works):
                return 200, {"access_token": "user-jwt"}
            return 400, {"error_code": "email_not_confirmed"}
        if url.startswith(MAIL + "/api/v1/search"):
            return 200, {"messages": [{"ID": "m1"}]}
        if url == MAIL + "/api/v1/message/m1":
            return 200, {"HTML": f"{SB}/auth/v1/verify?token_hash=abc-123&amp;type=signup", "Text": ""}
        if method == "POST" and url == SB + "/auth/v1/verify":
            self.confirmed = True
            return 200, {}
        if url == API + "/auth/me":
            if headers.get("Authorization") != "Bearer user-jwt":
                return 401, {"detail": "Not authenticated"}
            if method == "DELETE":
                return 204, ""
            return 200, {"email": self.email, "id": USER_ID, "account_type": "applicant"}
        if method == "DELETE" and url.startswith(SB + "/auth/v1/admin/users/"):
            if headers.get("Authorization") != "Bearer " + SERVICE:
                return 401, {"msg": "bad token " + headers.get("Authorization", "")}
            return 200, {}
        if method == "POST" and url == API + "/autofill/claude/token":
            return 201, {"token": "personal"}
        if method == "POST" and url == API + "/mcp":
            return 200, {"result": {"serverInfo": {"name": "hireloop"}}}
        if url.startswith(WEB):
            return 200, '<script>window.hireloopSettings={}</script><meta content="http://localhost:3000/og.png">'
        return 200, {"ok": True}

    def deletes(self):
        return [url for method, url, _ in self.calls if method == "DELETE"]


def _run(monkeypatch, tmp_path, stack, *flags, service=SERVICE):
    module = _load()
    env = tmp_path / ".env"
    env.write_text(f"ANON_KEY=anon\nSERVICE_ROLE_KEY={service}\n", encoding="utf-8")
    monkeypatch.setattr(module, "call", stack)
    monkeypatch.setattr(sys, "argv", [
        "smoke_test.py", "--api", API, "--web", WEB, "--supabase", SB, "--mailpit", MAIL,
        "--env-file", str(env), *flags,
    ])
    return module.main()


def test_a_working_stack_passes_and_deletes_the_user_with_its_own_token(monkeypatch, tmp_path, capsys):
    stack = FakeStack()
    assert _run(monkeypatch, tmp_path, stack, "--require-email-confirm") == 0
    assert stack.deletes() == [API + "/auth/me"]
    assert "confirmed from the Mailpit email" in capsys.readouterr().out


def test_a_failed_sign_in_deletes_the_user_through_the_admin_api(monkeypatch, tmp_path, capsys):
    stack = FakeStack(sign_in_works=False)
    assert _run(monkeypatch, tmp_path, stack) == 1
    assert stack.deletes() == [f"{SB}/auth/v1/admin/users/{USER_ID}"]
    admin = next(h for m, _, h in stack.calls if m == "DELETE")
    assert admin == {"apikey": SERVICE, "Authorization": "Bearer " + SERVICE}
    out = capsys.readouterr().out
    assert "PASS  Delete test user (Supabase admin API)" in out
    assert SERVICE not in out


def test_a_refused_admin_delete_never_prints_the_service_key(monkeypatch, tmp_path, capsys):
    stack = FakeStack(sign_in_works=False)
    stack_call = stack.__call__

    def echoing(method, url, body=None, headers=None, form=False):
        if method == "DELETE":
            stack.calls.append((method, url, dict(headers or {})))
            return 401, {"msg": "rejected " + json.dumps(headers)}
        return stack_call(method, url, body, headers, form)

    assert _run(monkeypatch, tmp_path, echoing) == 1
    out = capsys.readouterr().out
    assert "FAIL  Delete test user (Supabase admin API)" in out
    assert SERVICE not in out


def test_no_service_key_reports_the_user_left_and_calls_nothing(monkeypatch, tmp_path, capsys):
    stack = FakeStack(sign_in_works=False)
    assert _run(monkeypatch, tmp_path, stack, service="") == 1
    assert stack.deletes() == []
    assert "no SERVICE_ROLE_KEY in the .env file" in capsys.readouterr().out


@pytest.mark.parametrize("flags, code", [((), 0), (("--require-email-confirm",), 1)])
def test_signing_in_before_the_email_is_confirmed(monkeypatch, tmp_path, capsys, flags, code):
    stack = FakeStack(signs_in_at_once=True)
    assert _run(monkeypatch, tmp_path, stack, *flags) == code
    out = capsys.readouterr().out
    if code:
        assert "FAIL  Confirm email" in out
    else:
        assert "auto-confirmed" in out
    assert stack.deletes() == [API + "/auth/me"]


def test_keep_user_deletes_nothing(monkeypatch, tmp_path):
    stack = FakeStack(sign_in_works=False)
    assert _run(monkeypatch, tmp_path, stack, "--keep-user") == 1
    assert stack.deletes() == []
