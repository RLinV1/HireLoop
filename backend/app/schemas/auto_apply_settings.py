"""GET and PUT /applicants/{id}/auto-apply/settings (Settings > Auto Apply
and Experimental features). The extension reads the same values in GET
/autofill/me's `auto_apply`."""
from pydantic import BaseModel, ConfigDict


class AutoApplySettings(BaseModel):
    """submit_for_me: the extension presses a queued job's own Submit once
    its form is filled with nothing left for the applicant. tick_terms: it
    ticks that form's terms, privacy-policy and data-processing consent
    boxes. swipe_deck: the website's experimental Swipe page."""

    model_config = ConfigDict(extra="forbid")

    submit_for_me: bool = True
    tick_terms: bool = True
    swipe_deck: bool = False
