"""City suggestions for every location box.

    GET /places?q=
        Up to eight cities the words lead, best first ("Brooklyn, NY").

Under two letters it answers an empty list. It needs a sign-in, as the
Education form's suggestions do, and it writes nothing. The list and its
search are `services/place_list.py`.
"""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, StringConstraints

from app.deps import get_current_account
from app.schemas.auth import AuthenticatedAccount
from app.services.address_list import AddressSuggestion, search_address
from app.services.place_list import search_places

router = APIRouter()

Box = Annotated[str, StringConstraints(max_length=200)]


class AddressSearch(BaseModel):
    field: Literal["address_line1", "address_city", "postal_code", "county"]
    address_line1: Box | None = None
    address_city: Box | None = None
    postal_code: Box | None = None
    county: Box | None = None


@router.get("/places")
def places(
    q: str = Query("", max_length=120),
    _account: AuthenticatedAccount = Depends(get_current_account),
) -> list[str]:
    return search_places(q)


@router.post("/places/address")
async def address(
    search: AddressSearch,
    _account: AuthenticatedAccount = Depends(get_current_account),
) -> list[AddressSuggestion]:
    return await search_address(**search.model_dump())
