"""GET and PUT /applicants/{id}/auto-apply/settings (Settings > Auto Apply
and Experimental features). The extension reads the same values in GET
/autofill/me's `auto_apply`."""
from pydantic import BaseModel, ConfigDict, field_validator


class AutoApplySettings(BaseModel):
    """submit_for_me: the extension presses a queued job's own Submit once
    its form is filled with nothing left for the applicant. tick_terms: always
    true, as the extension ticks terms boxes on every form; kept for installed
    extensions. swipe_deck: the website's experimental Swipe page.
    create_account_for_me: it presses a job site's Create Account button."""

    model_config = ConfigDict(extra="forbid")

    submit_for_me: bool = True
    tick_terms: bool = True
    swipe_deck: bool = False
    create_account_for_me: bool = True

    @field_validator("tick_terms")
    @classmethod
    def _always_ticked(cls, _: bool) -> bool:
        return True
