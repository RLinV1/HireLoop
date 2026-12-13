"""credits and billing

AI credits and Stripe Billing (docs/billing.md), off unless BILLING_ENABLED is
set. Four new tables, all empty until an install's owner turns billing on, so
applying this before the code is deployed changes nothing.

Revision ID: b7d2e9c4a618
Revises: c3e8a1f5d702
Create Date: 2026-12-13 01:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b7d2e9c4a618'
down_revision: str | Sequence[str] | None = 'c3e8a1f5d702'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ('credit_grants', 'credit_spends', 'billing_customers', 'stripe_events')


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'credit_grants',
        sa.Column('id', sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column('account_id', sa.Uuid(), nullable=False),
        sa.Column('bucket', sa.String(length=8), nullable=False),
        sa.Column('credits', sa.Integer(), nullable=False),
        sa.Column('remaining', sa.Integer(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('source_id', sa.String(length=255), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('remaining >= 0 AND remaining <= credits', name='credit_grants_remaining'),
        sa.CheckConstraint("bucket IN ('plan', 'pack')", name='credit_grants_bucket'),
        sa.ForeignKeyConstraint(['account_id'], ['auth.users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('source_id'),
    )
    op.create_index('ix_credit_grants_account', 'credit_grants', ['account_id', 'expires_at'])
    op.create_table(
        'credit_spends',
        sa.Column('id', sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column('account_id', sa.Uuid(), nullable=False),
        sa.Column('action', sa.String(length=32), nullable=False),
        sa.Column('credits', sa.Integer(), nullable=False),
        sa.Column('taken', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('refunded', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['account_id'], ['auth.users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_credit_spends_account', 'credit_spends', ['account_id', 'created_at'])
    op.create_table(
        'billing_customers',
        sa.Column('account_id', sa.Uuid(), nullable=False),
        sa.Column('stripe_customer_id', sa.String(length=255), nullable=False),
        sa.Column('subscription_id', sa.String(length=255), nullable=True),
        sa.Column('subscription_status', sa.String(length=32), nullable=True),
        sa.Column('current_period_end', sa.DateTime(timezone=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['account_id'], ['auth.users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('account_id'),
        sa.UniqueConstraint('stripe_customer_id'),
    )
    op.create_table(
        'stripe_events',
        sa.Column('event_id', sa.String(length=255), nullable=False),
        sa.Column('type', sa.String(length=64), nullable=False),
        sa.Column('received_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('event_id'),
    )
    # Every new table: deny-all to the anon key (../CLAUDE.md).
    for table in TABLES:
        op.execute(f'ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('stripe_events')
    op.drop_table('billing_customers')
    op.drop_index('ix_credit_spends_account', table_name='credit_spends')
    op.drop_table('credit_spends')
    op.drop_index('ix_credit_grants_account', table_name='credit_grants')
    op.drop_table('credit_grants')
