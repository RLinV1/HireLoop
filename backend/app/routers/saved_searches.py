"""An applicant's saved searches: the Jobs page's filters kept under a name.

    GET    /applicants/{applicant_id}/saved-searches       by name
    POST   /applicants/{applicant_id}/saved-searches       {name, query}: keeps it, or replaces
           the one with that name. 409 at MOST_SEARCHES.
    DELETE /applicants/{applicant_id}/saved-searches/{id}  204; 404 for one that is not theirs

`query` is the page's own address query, which the website reads through its
filter reader, so a value the page no longer offers is dropped there.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import assert_applicant_owns, get_current_account
from app.models.saved_searches import Saved_Search
from app.schemas.auth import AuthenticatedAccount
from app.schemas.saved_searches import SavedSearch, SearchToSave

MOST_SEARCHES = 30

router = APIRouter(prefix="/applicants/{applicant_id}/saved-searches", tags=["jobs"])


def owned(applicant_id: uuid.UUID, account: AuthenticatedAccount = Depends(get_current_account)) -> uuid.UUID:
    assert_applicant_owns(account, applicant_id)
    return applicant_id


@router.get("", response_model=list[SavedSearch])
async def list_saved_searches(
    applicant_id: uuid.UUID = Depends(owned), db: AsyncSession = Depends(get_session)
) -> list[Saved_Search]:
    return list(await db.scalars(
        select(Saved_Search)
        .where(Saved_Search.applicant_id == applicant_id)
        .order_by(func.lower(Saved_Search.name), Saved_Search.id)
    ))


@router.post("", response_model=SavedSearch)
async def save_search(
    body: SearchToSave, applicant_id: uuid.UUID = Depends(owned), db: AsyncSession = Depends(get_session)
) -> Saved_Search:
    others = await db.scalar(
        select(func.count()).where(Saved_Search.applicant_id == applicant_id, Saved_Search.name != body.name)
    )
    if others >= MOST_SEARCHES:
        raise HTTPException(409, f"You can keep {MOST_SEARCHES} searches. Delete one first.")
    saved = await db.scalar(
        insert(Saved_Search)
        .values(applicant_id=applicant_id, name=body.name, query=body.query)
        .on_conflict_do_update(
            constraint="saved_searches_applicant_name_key", set_={"query": body.query}
        )
        .returning(Saved_Search)
    )
    await db.commit()
    return saved


@router.delete("/{search_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_search(
    search_id: uuid.UUID, applicant_id: uuid.UUID = Depends(owned), db: AsyncSession = Depends(get_session)
) -> Response:
    gone = await db.scalar(
        delete(Saved_Search)
        .where(Saved_Search.id == search_id, Saved_Search.applicant_id == applicant_id)
        .returning(Saved_Search.id)
    )
    if gone is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You have no such saved search.")
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
