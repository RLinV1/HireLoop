import logging

import httpx
from fastapi import HTTPException, status

from app.config import get_settings

logger = logging.getLogger(__name__)

TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


async def verify_turnstile(token: str | None) -> None:
    """Verify a Turnstile token server-side. Skips when no secret is configured
    (local dev). Raises 400 when the token is missing or invalid."""
    secret = get_settings().turnstile_secret_key
    # Empty counts as unset: .env.example and selfhost/.env leave it empty.
    if not secret:
        return
    if not token:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "CAPTCHA verification required.")
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.post(
                TURNSTILE_VERIFY_URL,
                data={"secret": secret, "response": token},
            )
        result = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.error("Turnstile verification request failed: %s", exc)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "CAPTCHA verification is temporarily unavailable. Please try again.",
        ) from exc
    if not result.get("success"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "CAPTCHA verification failed.")
