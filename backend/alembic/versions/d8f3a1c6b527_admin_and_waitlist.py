"""admin flag and waitlist

`applicant_profiles.is_admin` marks an admin an owner made (the owners stay
on HIRELOOP_ADMINS). `waitlist_entries` holds each request to join an
invite-only HireLoop until its sign-up uses it.

Revision ID: d8f3a1c6b527
Revises: c1f7b4e8d295
Create Date: 2026-12-25 12:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'd8f3a1c6b527'
down_revision: str | Sequence[str] | None = 'c1f7b4e8d295'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('applicant_profiles', sa.Column(
        'is_admin', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.create_table(
        'waitlist_entries',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('email', sa.String(length=100), nullable=False),
        sa.Column('reason', sa.String(length=1000), nullable=False),
        sa.Column('status', sa.String(length=16), server_default='waiting', nullable=False),
        sa.Column('token_hash', sa.String(length=64), nullable=True),
        sa.Column('mailed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('decided_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('decided_by', sa.Uuid(), nullable=True),
        sa.Column('emailed_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("status IN ('unconfirmed', 'waiting', 'approved', 'declined')", name='waitlist_entries_status_check'),
        sa.ForeignKeyConstraint(['decided_by'], ['applicant_profiles.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('token_hash'),
    )
    op.create_index(op.f('ix_waitlist_entries_created_at'), 'waitlist_entries', ['created_at'])
    op.create_index(op.f('ix_waitlist_entries_email'), 'waitlist_entries', ['email'])
    op.create_index(op.f('ix_waitlist_entries_mailed_at'), 'waitlist_entries', ['mailed_at'])
    op.create_index(
        'waitlist_entries_one_per_email', 'waitlist_entries', ['email'], unique=True,
        postgresql_where=sa.text("status <> 'unconfirmed'"))
    op.create_index(op.f('ix_waitlist_entries_decided_by'), 'waitlist_entries', ['decided_by'])
    op.execute('ALTER TABLE public.waitlist_entries ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('waitlist_entries')
    op.drop_column('applicant_profiles', 'is_admin')
