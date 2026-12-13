"""
Company logos for the Jobs page, served from the stack (`services/company_logos.py`).

    GET /company-logos/{domain}   the icon of the company's own website

Public, like the Jobs page: an `<img>` sends no token. It answers only for a
registered domain some job posting names (`job_postings.company_domain`), so
it can't be used to read an arbitrary host. 200 is the image with its type and
a day of browser caching; 404 means no icon (the page then shows the
company's initials), a domain no posting names, or COMPANY_LOGOS=0. A 404
for a site that could not be reached just now is `no-store`, so the browser
asks again on the next load rather than keeping the initials for a day. An
SVG is sent with a CSP that runs no script.
"""

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.queries.company_logos import domain_known
from app.services.company_logos import DOMAIN, Unreachable, cached_logo

router = APIRouter()


@router.get("/company-logos/{domain}")
async def company_logo(domain: str, session: AsyncSession = Depends(get_session)) -> Response:
    domain = domain.lower()
    if not DOMAIN.fullmatch(domain) or not await domain_known(session, domain):
        raise HTTPException(status_code=404, detail="No logo")
    try:
        found = await cached_logo(session, domain)
    except Unreachable:
        raise HTTPException(status_code=404, detail="No logo yet", headers={"Cache-Control": "no-store"}) from None
    await session.commit()
    if found is None:
        raise HTTPException(status_code=404, detail="No logo", headers={"Cache-Control": "public, max-age=86400"})
    content, kind = found
    return Response(
        content=content,
        media_type=kind,
        headers={
            "Cache-Control": "public, max-age=86400",
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
            "X-Content-Type-Options": "nosniff",
        },
    )
