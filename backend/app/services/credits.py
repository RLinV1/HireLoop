"""
AI credits (docs/billing.md): what an account has, granting, spending and
refunding. Off unless BILLING_ENABLED is set; off, `spend` answers None and
nothing is read or written.

1 credit is 1 cent of AI. Credits arrive in grants (app/models/billing.py): a
plan grant each paid month, a pack grant each pack bought. A grant past its
expiry counts for nothing. Plan credits are spent before pack credits, and
within each the grant that expires first goes first, so a user loses as few
credits to expiry as possible.

How an AI feature pays, once the own-key model router calls this:

    spent = await credits.spend(db, account_id, credits.Action.TAILOR)
    if spent is None:   # billing off, or not enough credits
        ...use the user's own AI key, or ask them for one
    await db.commit()   # before the model call: the grant rows stay locked
                        # until the commit, so keep it short
    try:
        ...call the model
    except ...:
        await credits.refund(db, spent)
        await db.commit()

Spending locks the account's live grants (SELECT ... FOR UPDATE), so two
requests at once can't both spend the same credits; the second waits for the
first's commit and then sees what is left. Functions flush and never commit:
the router commits.
"""

import datetime
import uuid
from dataclasses import dataclass
from enum import StrEnum

from sqlalchemy import case, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.billing import Credit_Grant, Credit_Spend

PLAN = "plan"
PACK = "pack"


class Action(StrEnum):
    """AI actions that cost credits. Each one's price is the setting
    CREDITS_<NAME>."""

    TAILOR = "tailor"
    FORM_ANSWER = "form_answer"
    COVER_LETTER = "cover_letter"
    RESUME_READ = "resume_read"


@dataclass(frozen=True)
class Balance:
    plan: int
    pack: int

    @property
    def total(self) -> int:
        return self.plan + self.pack


def cost(action: Action) -> int:
    return getattr(get_settings(), f"credits_{action}")


def _now() -> datetime.datetime:
    return datetime.datetime.now(datetime.UTC)


def _live(account_id: uuid.UUID):
    return (
        Credit_Grant.account_id == account_id,
        Credit_Grant.remaining > 0,
        Credit_Grant.expires_at > _now(),
    )


async def balance(db: AsyncSession, account_id: uuid.UUID) -> Balance:
    """Unexpired credits the account has, plan and pack."""
    rows = await db.execute(
        select(Credit_Grant.bucket, func.sum(Credit_Grant.remaining))
        .where(*_live(account_id))
        .group_by(Credit_Grant.bucket)
    )
    sums = {bucket: int(total) for bucket, total in rows}
    return Balance(plan=sums.get(PLAN, 0), pack=sums.get(PACK, 0))


async def grant(
    db: AsyncSession,
    account_id: uuid.UUID,
    bucket: str,
    amount: int,
    expires_at: datetime.datetime,
    source_id: str | None,
) -> bool:
    """Add a grant. A second grant with the same source_id (a Stripe event or
    payment that was already granted) adds nothing and answers False."""
    if bucket not in (PLAN, PACK):
        raise ValueError(f"Unknown credit bucket {bucket!r}")
    if amount <= 0:
        return False
    result = await db.execute(
        insert(Credit_Grant)
        .values(
            account_id=account_id,
            bucket=bucket,
            credits=amount,
            remaining=amount,
            expires_at=expires_at,
            source_id=source_id,
        )
        .on_conflict_do_nothing(index_elements=["source_id"])
        .returning(Credit_Grant.id)
    )
    added = result.scalar_one_or_none() is not None
    await db.flush()
    return added


async def spend(db: AsyncSession, account_id: uuid.UUID, action: Action) -> int | None:
    """Take an action's credits from the account's live grants, plan first.
    Answers the spend's id (for `refund`), or None when billing is off or the
    account has fewer credits than the action costs, in which case nothing
    is taken."""
    if not get_settings().billing_enabled:
        return None
    price = cost(action)
    grants = (
        await db.execute(
            select(Credit_Grant)
            .where(*_live(account_id))
            .order_by(
                case((Credit_Grant.bucket == PLAN, 0), else_=1),
                Credit_Grant.expires_at,
                Credit_Grant.id,
            )
            .with_for_update()
        )
    ).scalars().all()
    if sum(g.remaining for g in grants) < price:
        return None
    taken: dict[str, int] = {}
    left = price
    for g in grants:
        if left == 0:
            break
        take = min(g.remaining, left)
        g.remaining -= take
        taken[str(g.id)] = take
        left -= take
    record = Credit_Spend(account_id=account_id, action=action, credits=price, taken=taken)
    db.add(record)
    await db.flush()
    return record.id


async def refund(db: AsyncSession, spend_id: int) -> None:
    """Give a spend's credits back to the grants they came from, once: the
    model call it paid for failed. An expired grant gets them back too and
    still counts for nothing."""
    record = (
        await db.execute(
            select(Credit_Spend).where(Credit_Spend.id == spend_id).with_for_update()
        )
    ).scalar_one_or_none()
    if record is None or record.refunded:
        return
    for grant_id, amount in record.taken.items():
        await db.execute(
            update(Credit_Grant)
            .where(Credit_Grant.id == int(grant_id))
            .values(remaining=func.least(Credit_Grant.remaining + amount, Credit_Grant.credits))
        )
    record.refunded = True
    await db.flush()
