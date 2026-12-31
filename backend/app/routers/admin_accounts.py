import datetime
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session, get_sessionmaker
from app.deps import get_admin, get_owner, is_owner, listed
from app.models.profiles import Applicant_Profile
from app.models.waitlist import Waitlist_Entry
from app.queries import admin_accounts as accounts
from app.queries import admin_actions, duplicates, feedback, waitlist
from app.routers.auth import erase_account
from app.schemas.admin_accounts import (
    AdminAction,
    AdminActions,
    AdminCounts,
    AdminFlag,
    AdminStats,
    AdminUser,
    AdminUsers,
)
from app.schemas.auth import AuthenticatedAccount
from app.schemas.waitlist import WaitlistEntry, WaitlistPage, WaitlistStatus
from app.services.sign_ins import SignIn, last_sign_ins
from app.services.waitlist_email import send_approval_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin-accounts"])

RESEND_AFTER = datetime.timedelta(minutes=1)


@router.get("/counts", response_model=AdminCounts)
async def admin_counts(
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> AdminCounts:
    users, admins = await accounts.count_users(db, get_settings().admins)
    return AdminCounts(
        users=users,
        admins=admins,
        waiting=(await waitlist.count_by_status(db))["waiting"],
        feedback=(await feedback.count_by_status(db))["new"],
        duplicates=await duplicates.count_open(db),
    )


@router.get("/stats", response_model=AdminStats)
async def admin_stats(
    days: int = Query(30, ge=1, le=30),
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> AdminStats:
    by_day, systems = await accounts.read_stats(db, days)
    return AdminStats(**await accounts.count_now(db), days=by_day, systems=systems)


@router.get("/actions", response_model=AdminActions)
async def list_admin_actions(
    page: int = Query(1, ge=1, le=10_000),
    _owner: AuthenticatedAccount = Depends(get_owner),
    db: AsyncSession = Depends(get_session),
) -> AdminActions:
    rows, total = await admin_actions.list_actions(db, page)
    return AdminActions(
        actions=[AdminAction.model_validate(row) for row in rows],
        total=total,
        page_size=admin_actions.PAGE_SIZE,
    )


@router.get("/users", response_model=AdminUsers)
async def list_users(
    q: str = Query("", max_length=100, pattern=r"^[^\x00]*$"),
    admins: bool = False,
    page: int = Query(1, ge=1, le=10_000),
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> AdminUsers:
    owners = get_settings().admins
    rows, total = await accounts.list_users(db, owners, q.strip(), admins, page)
    sign_ins = await last_sign_ins([row.id for row in rows])
    return AdminUsers(
        users=[_shown(row, owners, sign_ins.get(row.id, SignIn(None, []))) for row in rows],
        total=total,
        page_size=accounts.PAGE_SIZE,
    )


def _shown(row, owners: list[str], sign_in: SignIn) -> AdminUser:
    return AdminUser(
        id=row.id,
        email=row.email,
        full_name=row.full_name,
        role="owner" if listed(row, owners) else "admin" if row.is_admin else "user",
        joined_at=row.created_at,
        last_sign_in_at=sign_in.at,
        signs_in_with=sign_in.providers,
        onboarding_completed=row.onboarding_completed_at is not None,
        saved=row.saved,
        in_progress=row.in_progress,
        applied=row.applied,
        resumes=row.resumes,
    )


async def _target(db: AsyncSession, account_id: uuid.UUID) -> Applicant_Profile:
    await accounts.hold_account(db, account_id)
    target = await accounts.get_user(db, account_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That account is gone.")
    if listed(target, get_settings().admins):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No one can change the main admin here.")
    return target


@router.put("/users/{account_id}/admin", status_code=status.HTTP_204_NO_CONTENT)
async def set_admin(
    account_id: uuid.UUID,
    body: AdminFlag,
    owner: AuthenticatedAccount = Depends(get_owner),
    db: AsyncSession = Depends(get_session),
) -> None:
    target = await _target(db, account_id)
    if target.is_admin != body.is_admin:
        await admin_actions.record(db, owner, "made_admin" if body.is_admin else "revoked_admin", target.email)
    target.is_admin = body.is_admin
    await db.commit()
    logger.info("Admin %s set is_admin=%s on %s", owner.id, body.is_admin, account_id)


@router.delete("/users/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    account_id: uuid.UUID,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> None:
    target = await _target(db, account_id)
    if account_id == admin.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Delete your own account in Settings.")
    if target.is_admin and not is_owner(admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the main admin can delete another admin.")
    email = target.email
    async with get_sessionmaker()() as now:
        await waitlist.drop_request(now, email)
        await now.commit()
    await erase_account(account_id)
    await admin_actions.record(db, admin, "deleted_account", email)
    await db.commit()
    logger.info("Admin %s deleted account %s", admin.id, account_id)


@router.get("/waitlist", response_model=WaitlistPage)
async def list_waitlist(
    show: WaitlistStatus = Query("waiting", alias="status"),
    page: int = Query(1, ge=1, le=10_000),
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> WaitlistPage:
    entries = await waitlist.list_entries(db, show, page)
    return WaitlistPage(
        entries=[WaitlistEntry.model_validate(entry) for entry in entries],
        counts=await waitlist.count_by_status(db),
        page_size=waitlist.PAGE_SIZE,
    )


@router.post("/waitlist/{entry_id}/approve", response_model=WaitlistEntry)
async def approve_request(
    entry_id: uuid.UUID,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> WaitlistEntry:
    entry = await _decide(db, entry_id, "approved", admin)
    now = datetime.datetime.now(datetime.UTC)
    if entry.emailed_at and now - entry.emailed_at < RESEND_AFTER:
        await db.commit()
        return WaitlistEntry.model_validate(entry)
    entry.emailed_at = now
    approved = WaitlistEntry.model_validate(entry)
    await db.commit()
    if await send_approval_email(approved.email):
        return approved
    entry = await waitlist.lock_entry(db, entry_id)
    if entry is not None and entry.emailed_at == now:
        entry.emailed_at = None
    await db.commit()
    return approved.model_copy(update={"emailed_at": None})


@router.post("/waitlist/{entry_id}/decline", response_model=WaitlistEntry)
async def decline_request(
    entry_id: uuid.UUID,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> WaitlistEntry:
    await waitlist.hold_waitlist(db)
    row = await waitlist.lock_entry(db, entry_id)
    if row is not None and row.status == "unconfirmed":
        removed = WaitlistEntry.model_validate(row).model_copy(update={"status": "declined"})
        await db.delete(row)
        await admin_actions.record(db, admin, "declined_request", removed.email)
        await db.commit()
        return removed
    entry = WaitlistEntry.model_validate(await _decide(db, entry_id, "declined", admin))
    await db.commit()
    return entry


async def _decide(
    db: AsyncSession, entry_id: uuid.UUID, decision: WaitlistStatus, admin: AuthenticatedAccount
) -> Waitlist_Entry:
    await waitlist.hold_waitlist(db)
    entry = await waitlist.lock_entry(db, entry_id)
    if entry is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That request is gone.")
    if entry.status == "unconfirmed" and decision == "approved":
        await waitlist.drop_others(db, entry.email, entry.id)
        entry.token_hash = None
    if entry.status != decision:
        entry.status = decision
        entry.decided_at = datetime.datetime.now(datetime.UTC)
        entry.decided_by = admin.id
        entry.emailed_at = None
        action = "approved_request" if decision == "approved" else "declined_request"
        await admin_actions.record(db, admin, action, entry.email)
    return entry
