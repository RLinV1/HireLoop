import contextlib
import time
from collections.abc import Iterator

from prometheus_client import Histogram, start_http_server
from starlette.types import ASGIApp, Message, Receive, Scope, Send

DURATION = Histogram(
    "hireloop_http_request_duration_seconds",
    "Time to answer a request, by route template.",
    ["method", "route", "status"],
    buckets=(0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60),
)

METHODS = frozenset({"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"})
PROBES = frozenset({"/health", "/health/db"})
STREAMS = (b"text/event-stream", b"application/x-ndjson")


def route_of(scope: Scope) -> str:
    route = scope.get("route")
    if route is not None:
        return route.path
    if "endpoint" in scope and not scope.get("path_params"):
        return scope["path"]
    return "unmatched"


class RequestMetrics:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] in PROBES:
            await self.app(scope, receive, send)
            return

        status: int | None = None
        stream = False

        async def watch(message: Message) -> None:
            nonlocal status, stream
            if message["type"] == "http.response.start":
                status = message["status"]
                content_type = dict(message.get("headers", ())).get(b"content-type", b"")
                stream = content_type.startswith(STREAMS)
            await send(message)

        start = time.perf_counter()
        try:
            await self.app(scope, receive, watch)
        except Exception:
            status = 500
            raise
        finally:
            if status is not None and not stream:
                method = scope["method"] if scope["method"] in METHODS else "other"
                DURATION.labels(method, route_of(scope), f"{status // 100}xx").observe(time.perf_counter() - start)


@contextlib.contextmanager
def serving(port: int) -> Iterator[None]:
    if not port:
        yield
        return
    server, thread = start_http_server(port)
    try:
        yield
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
