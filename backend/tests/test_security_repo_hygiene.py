"""
Secrets stay out of the repo and out of the web app's container
(docs/security-audit.md, "Secrets"). Root CLAUDE.md: no secrets in the repo,
`.env` files stay local, and the service-role key and every connection
string stay in the API. These read the repo's files and the Compose file as
text.

Standard library only, so it also runs without the backend's venv:
`uvx pytest --noconftest -p no:cacheprovider tests/test_security_repo_hygiene.py`
from backend/. The git checks skip outside a git checkout.
"""

import re
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
COMPOSE = REPO / "selfhost" / "docker-compose.yml"

# Only the API (and the auth, storage and database services) may hold these.
SERVER_SECRETS = {
    "SERVICE_ROLE_KEY", "SUPABASE_SERVICE_KEY", "SITE_ACCOUNTS_KEY", "GMAIL_ENCRYPTION_KEY",
    "POSTGRES_PASSWORD", "DATABASE_URL", "DIRECT_URL", "JWT_KEYS", "JWT_SECRET",
    "GOOGLE_OAUTH_CLIENT_SECRET", "SCOUT_API_KEY",
}
# A real credential's shape, by issuer.
SECRET_SHAPES = re.compile(
    r"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----"
    r"|AKIA[0-9A-Z]{16}"
    r"|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}"
    r"|sk-ant-[A-Za-z0-9_-]{20,}"
    r"|xox[abpr]-[0-9A-Za-z-]{10,}"
    r"|AIza[0-9A-Za-z_-]{35}"
    r"|sk_live_[0-9A-Za-z]{20,}"
)


def _git(*args: str) -> subprocess.CompletedProcess:
    if shutil.which("git") is None or not (REPO / ".git").exists():
        pytest.skip("not a git checkout")
    return subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True, check=False)


def _tracked() -> list[str]:
    return [name for name in _git("ls-files", "-z").stdout.split("\0") if name]


def _service(name: str) -> str:
    """One service's block of the Compose file, as text."""
    text = COMPOSE.read_text(encoding="utf-8")
    match = re.search(rf"^  {re.escape(name)}:\n(.*?)(?=^  [a-z][a-z0-9-]*:\n|^[a-z])", text, re.MULTILINE | re.DOTALL)
    assert match, f"no {name} service in {COMPOSE}"
    return match.group(1)


@pytest.mark.parametrize(
    "path", [".env", "selfhost/.env", "backend/.env", "frontend/.env", "frontend/.env.local", "scout/.env"]
)
def test_env_files_are_git_ignored(path):
    assert _git("check-ignore", "-q", path).returncode == 0, f"{path} is not ignored"


def test_no_env_file_is_tracked():
    env = [name for name in _tracked() if re.search(r"(^|/)\.env(\.|$)", name) and not name.endswith(".env.example")]
    assert env == []


def test_no_tracked_file_holds_a_credential():
    found = []
    for name in _tracked():
        path = REPO / name
        if not path.is_file() or path.stat().st_size > 2_000_000:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        if match := SECRET_SHAPES.search(text):
            found.append(f"{name}: {match.group(0)[:12]}...")
    assert found == []


@pytest.mark.parametrize("example", [".env.example", "selfhost/.env.example", "frontend/.env.example"])
def test_env_templates_hold_no_secret_value(example):
    path = REPO / example
    if not path.exists():
        pytest.skip(f"no {example}")
    filled = []
    for line in path.read_text(encoding="utf-8").splitlines():
        key, sep, value = line.partition("=")
        key, value = key.strip(), value.strip().strip("'\"")
        if not sep or key.startswith("#") or not re.search(r"KEY|SECRET|PASSWORD|TOKEN", key):
            continue
        if value and not value.startswith(("your-", "<")) and not key.endswith(("_PER_ROUND", "SITE_KEY")):
            filled.append(f"{key}={value[:6]}...")
    assert filled == []


def test_the_web_container_gets_no_server_secret():
    """The Next server runs untrusted page code paths; it gets the anon key
    and the API's address, never the service-role key or a database URL."""
    web = _service("web")
    named = {name for name in SERVER_SECRETS if re.search(rf"\b{name}\b", web)}
    assert named == set()
    # The block was read: the web app does get the API's address, and the
    # API block next to it does hold the service key.
    assert "API_URL" in web
    assert "SUPABASE_SERVICE_KEY" in _service("api")


def test_no_build_time_public_variable_carries_a_secret():
    """A NEXT_PUBLIC_ value is written into the browser's JavaScript."""
    leaks = [
        line.strip()
        for line in COMPOSE.read_text(encoding="utf-8").splitlines()
        if "NEXT_PUBLIC_" in line and any(re.search(rf"\b{name}\b", line) for name in SERVER_SECRETS)
    ]
    assert leaks == []


def test_every_published_port_listens_on_this_computer_only():
    """The API, the database, Supabase's gateway and Mailpit publish on
    127.0.0.1. The web app's address is WEB_BIND, 127.0.0.1 unless the
    self-hoster opens it on purpose."""
    ports = re.findall(r"^\s+- \"?([^\s\"]+:\d+)\"?\s*$", COMPOSE.read_text(encoding="utf-8"), re.MULTILINE)
    published = [p for p in ports if re.search(r":\d+$", p) and p.count(":") >= 1]
    open_ports = [p for p in published if not p.startswith(("127.0.0.1:", "${WEB_BIND:-127.0.0.1}:"))]
    assert published, "no published ports found; did the Compose file's layout change?"
    assert open_ports == []


def test_the_api_image_never_trusts_every_forwarder():
    """uvicorn with `--forwarded-allow-ips "*"` takes the leftmost
    X-Forwarded-For address, which the client writes itself, so any caller
    could pick the address the per-address brakes see. The image names its
    trusted hops in FORWARDED_ALLOW_IPS (app/client_address.py)."""
    dockerfile = (REPO / "selfhost" / "api.Dockerfile").read_text(encoding="utf-8")
    cmd = next(line for line in dockerfile.splitlines() if line.startswith("CMD ") and "uvicorn" in line)
    assert "--forwarded-allow-ips" not in cmd
    default = re.search(r"^ENV FORWARDED_ALLOW_IPS=(\S+)$", dockerfile, re.MULTILINE)
    assert default, "the image sets no FORWARDED_ALLOW_IPS default"
    assert "*" not in default.group(1)
    passed = re.search(r"FORWARDED_ALLOW_IPS:\s*(\S+)", _service("api"))
    if passed:
        assert "*" not in passed.group(1)


def test_every_action_is_pinned_to_a_commit():
    unpinned = [
        f"{path.name}: {used}"
        for path in sorted((REPO / ".github" / "workflows").glob("*.yml"))
        for used in re.findall(r"^\s*(?:- )?uses:\s*(\S+)", path.read_text(encoding="utf-8"), re.MULTILINE)
        if not used.startswith("./") and not re.search(r"@[0-9a-f]{40}$", used)
    ]
    assert unpinned == []


def test_grafana_refuses_to_start_with_no_admin_password():
    """An .env made before GRAFANA_PASSWORD existed would start Grafana as
    admin/admin on the local port (docs/observability.md)."""
    grafana = _service("grafana")
    assert '[ -z "$$GF_SECURITY_ADMIN_PASSWORD" ]' in grafana
    guard = grafana[grafana.index("[ -z"):]
    assert guard.index("exit 1") < guard.index("exec /run.sh")
    assert "GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_PASSWORD:-}" in grafana


def test_no_optional_service_needs_a_variable_to_start_the_stack():
    """Compose checks ${VAR:?} in every service, even one whose profile is
    off, so one there would stop the default stack from starting."""
    text = COMPOSE.read_text(encoding="utf-8")
    services = text[text.index("\nservices:\n"):text.index("\nvolumes:\n")]
    names = re.findall(r"^  ([a-z][a-z0-9-]*):\n", services, re.MULTILINE)
    optional = [name for name in names if "\n    profiles:" in "\n" + _service(name)]
    assert "grafana" in optional
    def settings(name):
        return "\n".join(line for line in _service(name).splitlines() if not line.lstrip().startswith("#"))

    assert [name for name in optional if ":?" in settings(name)] == []
