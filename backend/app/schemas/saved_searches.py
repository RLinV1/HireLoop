import uuid
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

NO_CONTROLS = r"^[^\x00-\x1f\x7f]*$"


class SearchToSave(BaseModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60, pattern=NO_CONTROLS)
    ]
    query: Annotated[str, StringConstraints(min_length=1, max_length=4000, pattern=NO_CONTROLS)]


class SavedSearch(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    query: str
