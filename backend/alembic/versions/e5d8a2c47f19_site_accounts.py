"""site_accounts

The sign-ins a student keeps on hiring systems' sites (Workday, iCIMS,
Taleo...), with the password sealed by SITE_ACCOUNTS_KEY
(app/models/site_accounts.py, app/services/site_secrets.py).

Revision ID: e5d8a2c47f19
Revises: a16dd9dcd8ee
Create Date: 2026-12-10 07:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5d8a2c47f19'
down_revision: Union[str, Sequence[str], None] = 'a16dd9dcd8ee'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'site_accounts',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('site', sa.String(length=253), nullable=False),
        sa.Column('label', sa.String(length=200), server_default='', nullable=False),
        sa.Column('login', sa.String(length=320), nullable=False),
        sa.Column('password_sealed', sa.LargeBinary(), nullable=False),
        sa.Column('key_version', sa.SmallInteger(), server_default=sa.text('1'), nullable=False),
        sa.Column('sign_in_url', sa.String(length=2000), server_default='', nullable=False),
        sa.Column('last_filled_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('applicant_id', 'site', 'login', name='site_accounts_owner_site_login'),
    )
    op.create_index(op.f('ix_site_accounts_applicant_id'), 'site_accounts', ['applicant_id'], unique=False)
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.site_accounts ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_site_accounts_applicant_id'), table_name='site_accounts')
    op.drop_table('site_accounts')
