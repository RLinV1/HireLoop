"""City suggestions for every location box.

    GET /places?q=
        Up to eight cities the words lead, best first ("Brooklyn, NY").

Under two letters it answers an empty list. It needs a sign-in, as the
Education form's suggestions do, and it writes nothing. The list and its
search are `services/place_list.py`.
"""

from fastapi import APIRouter, Depends, Query

from app.deps import get_current_account
from app.schemas.auth import AuthenticatedAccount
from app.services.place_list import search_places

router = APIRouter()


@router.get("/places")
async def places(
    q: str = Query("", max_length=120),
    _account: AuthenticatedAccount = Depends(get_current_account),
) -> list[str]:
    return search_places(q)
