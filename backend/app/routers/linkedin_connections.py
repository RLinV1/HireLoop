"""The applicant's own LinkedIn connections, imported from the Connections.csv
LinkedIn gives each member (docs/connections.md, "People you know").
Signed-in applicants only; every read and write is the token's own account.

GET    /connections/mine[?company=]  -> MyConnections
       How many are imported and when; with `company`, the people there (at
       most 10, and `total`), matched by the folded company name.
PUT    /connections/mine (file)      -> MyConnections
       Replaces the import. A refused file (422, or 413 past 5 MB or 30,000
       rows) leaves the old one. 409 when two uploads run at once.
DELETE /connections/mine             -> 204

The file is read in memory and not kept; its email column is never read.
"""

import asyncio
import uuid

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auto_apply.briefs import company_key
from app.db import get_session
from app.deps import get_current_account
from app.queries import linkedin_connections as store
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.linkedin_connections import KnownPersonOut, MyConnections
from app.services import linkedin_import

router = APIRouter(tags=["connections"])


def _applicant(account: AuthenticatedAccount = Depends(get_current_account)) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can import connections.")
    return account.id


async def _mine(session: AsyncSession, applicant_id: uuid.UUID, company: str = "") -> MyConnections:
    count, imported_at = await store.summary(session, applicant_id)
    people, total = await store.people_at(session, applicant_id, company_key(company))
    return MyConnections(
        count=count,
        imported_at=imported_at,
        people=[KnownPersonOut.model_validate(person) for person in people],
        total=total,
    )


@router.get("/connections/mine", response_model=MyConnections)
async def my_connections(
    company: str = Query("", max_length=300),
    applicant_id: uuid.UUID = Depends(_applicant),
    session: AsyncSession = Depends(get_session),
) -> MyConnections:
    return await _mine(session, applicant_id, company)


@router.put("/connections/mine", response_model=MyConnections)
async def import_connections(
    file: UploadFile,
    applicant_id: uuid.UUID = Depends(_applicant),
    session: AsyncSession = Depends(get_session),
) -> MyConnections:
    data = await file.read(linkedin_import.MAX_BYTES + 1)
    try:
        rows = await asyncio.to_thread(linkedin_import.parse, data)
    except linkedin_import.BadFile as exc:
        raise HTTPException(exc.status, str(exc)) from exc
    try:
        await store.replace(session, applicant_id, rows)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Another import is running. Try again.") from None
    return await _mine(session, applicant_id)


@router.delete("/connections/mine", status_code=204)
async def remove_connections(
    applicant_id: uuid.UUID = Depends(_applicant),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await store.remove(session, applicant_id)
    await session.commit()
    return Response(status_code=204)
