"""limited tries

`limited_tries` holds the tries that count against a sign-in, password or code
limit, so a restart keeps them and every API process shares them. The key is a
hash: no email or address is stored.

Revision ID: f96c2b4d7e03
Revises: e85b1a3c6d92
Create Date: 2026-12-30 23:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'f96c2b4d7e03'
down_revision: str | Sequence[str] | None = 'e85b1a3c6d92'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'limited_tries',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('key', sa.String(length=64), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_limited_tries_key_expires_at', 'limited_tries', ['key', 'expires_at'])
    op.create_index(op.f('ix_limited_tries_expires_at'), 'limited_tries', ['expires_at'])
    op.execute('ALTER TABLE public.limited_tries ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('limited_tries')
