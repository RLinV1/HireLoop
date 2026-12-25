"""applicant_profiles.phone_country holds the country too (issue #352)

"+1" alone can't tell Canada from the United States, so the column now takes
"Canada (+1)". Codes saved before stay as they are. Widening a varchar
rewrites no rows. Apply it before the deploy: until then, saving a picked
country fails.

The downgrade keeps only the code of each saved country.

Revision ID: c7e2b9d41f60
Revises: a9c4e2f7b1d8
Create Date: 2026-12-25 18:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c7e2b9d41f60'
down_revision: str | Sequence[str] | None = 'a9c4e2f7b1d8'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        'applicant_profiles', 'phone_country',
        existing_type=sa.String(length=4), type_=sa.String(length=80), existing_nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        'applicant_profiles', 'phone_country',
        existing_type=sa.String(length=80), type_=sa.String(length=4), existing_nullable=True,
        postgresql_using=r"substring(phone_country from '\+[0-9]{1,3}')",
    )
