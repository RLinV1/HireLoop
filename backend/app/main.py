'''
main file for the backend app
'''

import asyncio
import contextlib
import logging
import math
import time
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.auto_apply import pipeline
from app.config import get_settings
from app.connector.server import ROUTES as CONNECTOR_ROUTES
from app.connector.server import connector
from app.db import get_sessionmaker
from app.metrics import RequestMetrics, serving
from app.routers.admin_accounts import router as admin_accounts_router
from app.routers.ai_settings import router as ai_settings_router
from app.routers.app_contract import router as app_contract_router
from app.routers.applications import router as applications_router
from app.routers.apply_app import router as apply_app_router
from app.routers.assistant import router as assistant_router
from app.routers.ats_score import router as ats_score_router
from app.routers.auth import router as auth_router
from app.routers.auto_apply import router as auto_apply_router
from app.routers.auto_apply_settings import router as auto_apply_settings_router
from app.routers.autofill import router as autofill_router
from app.routers.autofill_answers import router as autofill_answers_router
from app.routers.autofill_resumes import router as autofill_resumes_router
from app.routers.avatars import router as avatar_router
from app.routers.bank import router as bank_router
from app.routers.built_resumes import router as built_resumes_router
from app.routers.claude_requests import router as claude_requests_router
from app.routers.companies import follows_router as company_follows_router
from app.routers.companies import hidden_router as hidden_companies_router
from app.routers.companies import router as companies_router
from app.routers.company_jobs import router as company_jobs_router
from app.routers.company_logos import router as company_logos_router
from app.routers.connections import router as connections_router
from app.routers.connector import added_router as connector_added_router
from app.routers.connector import router as connector_router
from app.routers.cover_letters import router as cover_letters_router
from app.routers.documents import router as documents_router
from app.routers.duplicates import router as duplicates_router
from app.routers.education import router as education_router
from app.routers.extension_config import router as extension_config_router
from app.routers.feedback import router as feedback_router
from app.routers.fill_events import router as fill_events_router
from app.routers.fill_reports import router as fill_reports_router
from app.routers.gmail import router as gmail_router
from app.routers.google_calendar import router as google_calendar_router
from app.routers.intake import router as intake_router
from app.routers.interview_prep import router as interview_prep_router
from app.routers.job_system_requests import router as job_system_requests_router
from app.routers.jobs import router as jobs_router
from app.routers.linkedin_connections import router as linkedin_connections_router
from app.routers.notifications import router as notifications_router
from app.routers.pasted_answers import router as pasted_answers_router
from app.routers.places import router as places_router
from app.routers.preferences import router as preferences_router
from app.routers.profiles import router as profile_router
from app.routers.resume_reading import router as resume_reading_router
from app.routers.resumes import router as resume_router
from app.routers.saved_searches import router as saved_searches_router
from app.routers.scout import router as scout_router
from app.routers.scrape_health import router as scrape_health_router
from app.routers.sent_applications import router as sent_applications_router
from app.routers.sent_resumes import router as sent_resumes_router
from app.routers.site_accounts import router as site_accounts_router
from app.routers.tailor import router as tailor_router
from app.routers.tracker import router as tracker_router
from app.routers.uninstall_answers import router as uninstall_answers_router
from app.routers.waitlist import router as waitlist_router
from app.routers.writing_samples import router as writing_samples_router
from app.schemas.extension_config import version_key
from app.services import (
    daily_caps,
    gmail_reading,
    google_calendar,
    local_models,
    shared_limit,
)

logger = logging.getLogger(__name__)


async def _load_local_model() -> None:
    async def load() -> None:
        async with get_sessionmaker()() as session:
            await local_models.load_chosen(session)

    try:
        # Bounded: a database that is not up yet must not hold the start.
        await asyncio.wait_for(load(), timeout=5)
    except Exception:
        logger.warning("Could not read the chosen local model", exc_info=True)


@contextlib.asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # The local model picked in Settings > AI Models; a database that is
    # down leaves SCOUT_MODEL in use.
    await _load_local_model()
    # The connector's MCP server (KAN-377) answers only while this runs.
    with serving(get_settings().metrics_port):
        async with connector.running(), gmail_reading.running(), google_calendar.running(), shared_limit.running():
            yield


app = FastAPI(
    title="HireLoop",
    lifespan=lifespan,
)

# The extension's calls that send no version on purpose: the remote config
# (routers/extension_config.py, api.js publicFetch) is a plain public read,
# so the off switch reaches every build, even one below the minimum.
UNVERSIONED = frozenset({"/extension/config"})


@app.middleware("http")
async def extension_version(request: Request, call_next):
    """
    The extension names its version on every request (KAN-466). One older
    than MIN_EXTENSION_VERSION gets 426 with the minimum, and the panel asks
    the student to update. A request with no version is let through: the
    webapp's server sends none, and neither did builds before this. One from
    the extension (its chrome-extension:// origin) is logged at debug, to see
    how many old builds are still out there, except the remote config read
    (UNVERSIONED), which names no version on purpose.
    """
    sent = request.headers.get("x-workit-extension")
    if sent is None:
        if request.headers.get("origin", "").startswith("chrome-extension://") and request.url.path not in UNVERSIONED:
            logger.debug("Extension request with no version: %s %s", request.method, request.url.path)
        return await call_next(request)
    minimum = get_settings().min_extension_version
    version, floor = version_key(sent), version_key(minimum)
    if version is not None and floor is not None and version < floor:
        return JSONResponse(
            status_code=426,
            content={"detail": {"message": "Please update HireLoop.", "min_version": minimum}},
        )
    return await call_next(request)


app.add_middleware(RequestMetrics)

app.include_router(auth_router)
app.include_router(jobs_router)
app.include_router(app_contract_router)
app.include_router(companies_router)
app.include_router(company_follows_router)
app.include_router(hidden_companies_router)
app.include_router(company_logos_router)
app.include_router(applications_router)
app.include_router(auto_apply_router)
app.include_router(resume_router)
app.include_router(documents_router)
app.include_router(cover_letters_router)
app.include_router(avatar_router)
app.include_router(company_jobs_router)
app.include_router(scout_router)
app.include_router(profile_router)
app.include_router(bank_router)
app.include_router(intake_router)
app.include_router(built_resumes_router)
app.include_router(ats_score_router)
app.include_router(sent_resumes_router)
app.include_router(tailor_router)
app.include_router(assistant_router)
app.include_router(preferences_router)
app.include_router(saved_searches_router)
app.include_router(autofill_answers_router)
app.include_router(autofill_router)
app.include_router(autofill_resumes_router)
app.include_router(site_accounts_router)
app.include_router(claude_requests_router)
app.include_router(notifications_router)
app.include_router(gmail_router)
app.include_router(google_calendar_router)
app.include_router(ai_settings_router)
app.include_router(connector_router)
app.include_router(connector_added_router)
app.include_router(writing_samples_router)
app.include_router(pasted_answers_router)
app.include_router(fill_reports_router)
app.include_router(fill_events_router)
app.include_router(scrape_health_router)
app.include_router(resume_reading_router)
app.include_router(job_system_requests_router)
app.include_router(extension_config_router)
app.include_router(tracker_router)
app.include_router(interview_prep_router)
app.include_router(sent_applications_router)
app.include_router(uninstall_answers_router)
app.include_router(waitlist_router)
app.include_router(admin_accounts_router)
app.include_router(duplicates_router)
app.include_router(feedback_router)
app.include_router(apply_app_router)
app.include_router(education_router)
app.include_router(places_router)
app.include_router(connections_router)
app.include_router(auto_apply_settings_router)
app.include_router(linkedin_connections_router)
# The connector's MCP server and its OAuth endpoints (app/connector/server.py).
app.router.routes.extend(CONNECTOR_ROUTES)


@app.exception_handler(pipeline.NotFound)
async def not_found(request: Request, exc: pipeline.NotFound) -> JSONResponse:
    """Auto apply's steps (app/auto_apply/pipeline.py) raise NotFound for no
    such posting or application, and WrongStage for a step called out of
    order; every route answers them the same, so they are mapped here once."""
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(pipeline.WrongStage)
async def wrong_stage(request: Request, exc: pipeline.WrongStage) -> JSONResponse:
    return JSONResponse(status_code=409, content={"detail": str(exc)})


@app.exception_handler(daily_caps.OverDailyCap)
async def over_daily_cap(request: Request, exc: daily_caps.OverDailyCap) -> JSONResponse:
    """A write past its account's daily cap (app/services/daily_caps.py), from any route."""
    return JSONResponse(status_code=429, content={"detail": str(exc)})


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    '''
    FastAPI's own 422, except that a non-finite number in the echoed input is
    sent as a string. Python's JSON parser accepts Infinity and NaN, and the
    default handler echoes them back into a response that can't encode them,
    which turns a bad request into a 500.
    '''
    def finite(value: float) -> float | str:
        return value if math.isfinite(value) else str(value)

    return JSONResponse(
        status_code=422,
        content={"detail": jsonable_encoder(exc.errors(), custom_encoder={float: finite})},
    )

@app.get("/health")
async def health() -> dict[str, str | float]:
    '''
    Answers with this container's own clock (`server_time`, Unix seconds to
    the millisecond), so its gap from real time can be measured
    (`app.scripts.clock_check`): the clock token checks read is the
    container's, and the `Date` header of a reply through a proxy is the
    proxy's. On 2026-12-04 every new Google sign-in answered 401, most likely
    because this clock ran behind Supabase's, and nothing showed it (KAN-1019,
    `app/security.py`; KAN-1027). A time is no secret: any HTTP server sends one.
    '''
    return {"status": "ok", "server_time": round(time.time(), 3)}


@app.get("/health/db")
async def health_db(timing: bool = False) -> JSONResponse:
    '''
    check the health of the database. One query, and only the status, unless
    ?timing=true asks for the pool and the split wait: the route is public,
    so the extra query and the numbers are opt-in.
    '''
    try:
        # Splits the wait, timed in-process: "first" includes taking (or
        # opening) a connection, "again" is one round trip on it. A header
        # would not do: a proxy may drop Server-Timing
        start = time.perf_counter()
        async with get_sessionmaker()() as session:
            await session.execute(text("select 1"))
            first = time.perf_counter()
            if timing:
                await session.execute(text("select 1"))
                again = time.perf_counter()
                pool = type(session.bind.pool).__name__
    except Exception as exc:
        logger.exception("Database health check failed")

        return JSONResponse(
            status_code=503,
            content={
                "status": "unavailable",
                "error": type(exc).__name__,
                "hint": "Check .env and the server log for details.",
            },
        )

    body = {"status": "ok", "database": "reachable"}
    if timing:
        body |= {
            "pool": pool,
            "first_ms": round((first - start) * 1000),
            "again_ms": round((again - first) * 1000),
        }
    return JSONResponse(content=body)
