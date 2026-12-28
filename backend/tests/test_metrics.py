import asyncio
import socket
import urllib.request

import httpx
import pytest
from fastapi import APIRouter, FastAPI
from fastapi.responses import StreamingResponse
from prometheus_client import REGISTRY
from starlette.responses import PlainTextResponse
from starlette.routing import Route

from app import main, metrics

pytestmark = pytest.mark.anyio

COUNT = "hireloop_http_request_duration_seconds_count"


def counted(method: str, route: str, status: str) -> float:
    return REGISTRY.get_sample_value(COUNT, {"method": method, "route": route, "status": status}) or 0


def total() -> float:
    return sum(s.value for m in REGISTRY.collect() for s in m.samples if s.name == COUNT)


def small_app() -> FastAPI:
    app = FastAPI()
    app.add_middleware(metrics.RequestMetrics)

    @app.get("/metrics-test/{item_id}")
    async def item(item_id: int) -> dict[str, int]:
        return {"id": item_id}

    @app.get("/metrics-crash")
    async def crash() -> None:
        raise RuntimeError("boom")

    @app.get("/metrics-stream/{kind}")
    async def stream(kind: str) -> StreamingResponse:
        types = {"sse": "text/event-stream", "ndjson": "application/x-ndjson"}
        return StreamingResponse(iter(["x"]), media_type=types[kind])

    @app.get("/metrics-gone")
    async def gone() -> None:
        raise asyncio.CancelledError

    router = APIRouter(prefix="/metrics-prefix")

    @router.get("/{name}")
    async def named(name: str) -> str:
        return name

    app.include_router(router)

    async def plain(_) -> PlainTextResponse:
        return PlainTextResponse("ok")

    app.router.routes.append(Route("/metrics-plain", plain))
    return app


async def send(app: FastAPI, method: str, path: str) -> httpx.Response:
    transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.request(method, path)


async def test_an_id_counts_under_its_route_template():
    before = counted("GET", "/metrics-test/{item_id}", "2xx")
    await send(small_app(), "GET", "/metrics-test/41")
    await send(small_app(), "GET", "/metrics-test/42")
    assert counted("GET", "/metrics-test/{item_id}", "2xx") == before + 2


async def test_a_refused_request_keeps_its_route():
    before = counted("GET", "/metrics-test/{item_id}", "4xx")
    await send(small_app(), "GET", "/metrics-test/not-a-number")
    assert counted("GET", "/metrics-test/{item_id}", "4xx") == before + 1


async def test_a_crash_counts_as_5xx():
    before = counted("GET", "/metrics-crash", "5xx")
    assert (await send(small_app(), "GET", "/metrics-crash")).status_code == 500
    assert counted("GET", "/metrics-crash", "5xx") == before + 1


async def test_a_plain_starlette_route_keeps_its_path():
    before = counted("GET", "/metrics-plain", "2xx")
    await send(small_app(), "GET", "/metrics-plain")
    assert counted("GET", "/metrics-plain", "2xx") == before + 1


async def test_a_router_prefix_is_part_of_the_route():
    before = counted("GET", "/metrics-prefix/{name}", "2xx")
    await send(small_app(), "GET", "/metrics-prefix/a")
    assert counted("GET", "/metrics-prefix/{name}", "2xx") == before + 1


async def test_a_cancelled_request_is_no_error():
    before = total()
    with pytest.raises(asyncio.CancelledError):
        await send(small_app(), "GET", "/metrics-gone")
    assert total() == before


async def test_unknown_paths_and_methods_share_one_label():
    before = counted("GET", "unmatched", "4xx"), counted("other", "unmatched", "4xx")
    await send(small_app(), "GET", "/wp-login.php")
    await send(small_app(), "GET", "/.env")
    await send(small_app(), "MADEUP", "/x")
    after = counted("GET", "unmatched", "4xx"), counted("other", "unmatched", "4xx")
    assert after == (before[0] + 2, before[1] + 1)


@pytest.mark.parametrize("kind", ["sse", "ndjson"])
async def test_streams_are_not_counted(kind: str):
    before = total()
    assert (await send(small_app(), "GET", f"/metrics-stream/{kind}")).status_code == 200
    assert total() == before


async def test_the_api_counts_requests_but_not_probes_and_never_serves_the_metrics():
    before = total()
    await send(main.app, "GET", "/health")
    assert total() == before
    assert (await send(main.app, "GET", "/metrics")).status_code == 404
    assert total() == before + 1
    contract = counted("GET", "/app-contract", "2xx")
    assert (await send(main.app, "GET", "/app-contract")).status_code == 200
    assert counted("GET", "/app-contract", "2xx") == contract + 1


def test_served_on_its_own_port_and_off_with_no_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    with metrics.serving(port):
        body = urllib.request.urlopen(f"http://127.0.0.1:{port}/metrics", timeout=5).read().decode()
    assert "hireloop_http_request_duration_seconds" in body
    with metrics.serving(0), pytest.raises(OSError):
        urllib.request.urlopen(f"http://127.0.0.1:{port}/metrics", timeout=2)
