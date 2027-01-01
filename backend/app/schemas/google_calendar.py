from pydantic import BaseModel


class CalendarStatus(BaseModel):
    available: bool
    connected: bool = False
    address: str | None = None
    needs_sign_in: bool = False
    last_error: str | None = None


class CalendarDisconnected(BaseModel):
    calendar_removed: bool
