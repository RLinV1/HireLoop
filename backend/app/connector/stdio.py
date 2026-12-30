"""
A stdio bridge to the HireLoop MCP server (docs/claude-mcp.md), for MCP
clients that start a local command rather than reach a URL: Claude Desktop's
claude_desktop_config.json, and any client that can't reach a plain-http
localhost address. Claude Desktop's own "custom connectors" are reached from
Anthropic's cloud, so they can't open a self-hosted http://localhost API;
this bridge runs on the applicant's computer instead.

It reads MCP's newline-delimited JSON-RPC messages on stdin, POSTs each to
the Streamable HTTP endpoint (stateless, JSON answers: server.py) with the
personal token as a Bearer header, and writes each answer on stdout. Standard
library only, so it runs anywhere the API's image or a bare Python 3 does:

    docker exec -i -e HIRELOOP_TOKEN <api container> \\
        .venv/bin/python -m app.connector.stdio

Keep the token out of argv (shell history, `ps`): set HIRELOOP_TOKEN in the
calling process's env (a Claude Desktop "env" entry) so the bare
`-e HIRELOOP_TOKEN` inherits it, or use `docker exec --env-file <chmod 600
file>`. Never write `-e HIRELOOP_TOKEN=hl_...`.

HIRELOOP_TOKEN    a personal token (the extension's panel, Connect Your AI)
HIRELOOP_MCP_URL  the server, default http://localhost:8080/mcp (inside the
                  API's container); http://localhost:8000/mcp from the host
"""

import json
import os
import sys
import threading
import urllib.error
import urllib.request

DEFAULT_URL = "http://localhost:8080/mcp"
TIMEOUT_S = 300

_out = threading.Lock()


def _write(message: dict) -> None:
    with _out:
        sys.stdout.write(json.dumps(message, separators=(",", ":")) + "\n")
        sys.stdout.flush()


def _error(msg_id, text: str) -> None:
    if msg_id is not None:
        _write({"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32603, "message": text}})


def _messages(body: bytes, content_type: str) -> list[dict]:
    """The JSON-RPC messages in an answer: a JSON body, or the data lines of
    an event stream (the server answers JSON, but a client must take both)."""
    text = body.decode("utf-8", "replace").strip()
    if not text:
        return []
    if "text/event-stream" in content_type:
        found = []
        for line in text.splitlines():
            if line.startswith("data:") and line[5:].strip():
                found.append(json.loads(line[5:]))
        return found
    data = json.loads(text)
    return data if isinstance(data, list) else [data]


def forward(url: str, token: str, line: str) -> None:
    try:
        message = json.loads(line)
    except json.JSONDecodeError:
        return
    msg_id = message.get("id") if isinstance(message, dict) else None
    request = urllib.request.Request(url, data=line.encode(), method="POST", headers={
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "Authorization": f"Bearer {token}",
    })
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as res:
            body, kind = res.read(), res.headers.get("Content-Type", "")
    except urllib.error.HTTPError as exc:
        hint = " Copy a new prompt in the extension's Settings (Connect Your AI)." if exc.code == 401 else ""
        _error(msg_id, f"HireLoop answered {exc.code}.{hint}")
        return
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        _error(msg_id, f"Couldn't reach HireLoop at {url}: {exc}. Is the stack running?")
        return
    try:
        for answer in _messages(body, kind):
            _write(answer)
    except json.JSONDecodeError:
        _error(msg_id, "HireLoop sent an answer that isn't JSON.")


def main() -> int:
    token = os.environ.get("HIRELOOP_TOKEN", "").strip()
    url = os.environ.get("HIRELOOP_MCP_URL", DEFAULT_URL).strip()
    if not token:
        sys.stderr.write("Set HIRELOOP_TOKEN to the token in the prompt from the extension's Settings (Connect Your AI).\n")
        return 2
    for line in sys.stdin:
        if line.strip():
            # Each message on its own thread, so a long tool call never holds
            # up a ping or a cancel behind it.
            threading.Thread(target=forward, args=(url, token, line.strip()), daemon=True).start()
    # stdin closed: let the calls already sent finish.
    for thread in threading.enumerate():
        if thread is not threading.current_thread():
            thread.join(timeout=TIMEOUT_S)
    return 0


if __name__ == "__main__":
    sys.exit(main())
