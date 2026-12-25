"""applicant_profiles.phone_country and work_location (issues #305, #286)

`phone_country`: the country calling code forms ask beside the phone
("+44"), saved by the student so the extension no longer has to work it out
from the number or the home country and mark it to check.

`work_location`: where the student will work from, as forms ask it ("for
payroll tax purposes"): free text such as "New York, NY". Empty means the
home `location`.

Both are new nullable columns, so old code ignores them and they are safe to
apply before the deploy; apply them before, or the profile and the extension
answer 500 until they exist.

Revision ID: d3a7f5c1e842
Revises: c8e2f4a7b915
Create Date: 2026-12-25 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'd3a7f5c1e842'
down_revision: str | Sequence[str] | None = 'c8e2f4a7b915'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('applicant_profiles', sa.Column('phone_country', sa.String(length=4), nullable=True))
    op.add_column('applicant_profiles', sa.Column('work_location', sa.String(length=100), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('applicant_profiles', 'work_location')
    op.drop_column('applicant_profiles', 'phone_country')
