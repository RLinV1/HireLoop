"""One applicant's Auto Apply settings, with the defaults when none are saved
(models/auto_apply_settings.py)."""
import uuid

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.auto_apply_settings import Auto_Apply_Settings
from app.schemas.auto_apply_settings import AutoApplySettings


async def read(session: AsyncSession, applicant_id: uuid.UUID) -> AutoApplySettings:
    row = await session.get(Auto_Apply_Settings, applicant_id)
    if row is None:
        return AutoApplySettings()
    return AutoApplySettings(
        submit_for_me=row.submit_for_me, tick_terms=row.tick_terms, swipe_deck=row.swipe_deck,
        create_account_for_me=row.create_account_for_me,
        submit_without_review=row.submit_without_review,
    )


async def write(session: AsyncSession, applicant_id: uuid.UUID, new: AutoApplySettings) -> AutoApplySettings:
    saved = (await read(session, applicant_id)).model_copy(update=new.model_dump(exclude_unset=True))
    values = saved.model_dump()
    await session.execute(
        insert(Auto_Apply_Settings)
        .values(applicant_id=applicant_id, **values)
        .on_conflict_do_update(index_elements=["applicant_id"], set_=values)
    )
    # The router commits (a service never does).
    return saved
