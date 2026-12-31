import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.admin_actions import Admin_Action
from app.schemas.admin_accounts import AdminActionKind
from app.schemas.auth import AuthenticatedAccount

PAGE_SIZE = 50
KEPT_FOR = datetime.timedelta(days=365)


async def record(db: AsyncSession, admin: AuthenticatedAccount, action: AdminActionKind, account_email: str) -> None:
    await db.execute(delete(Admin_Action).where(Admin_Action.created_at < func.now() - KEPT_FOR))
    db.add(Admin_Action(admin_id=admin.id, admin_email=admin.email, action=action, account_email=account_email))


async def list_actions(db: AsyncSession, page: int) -> tuple[list[Admin_Action], int]:
    rows = await db.scalars(
        select(Admin_Action)
        .order_by(Admin_Action.created_at.desc(), Admin_Action.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    )
    return list(rows.all()), await db.scalar(select(func.count()).select_from(Admin_Action)) or 0
