"""architect and compliance roles

Revision ID: a8f3d5c7e214
Revises: c4d8f2a6b913
Create Date: 2026-12-27 20:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'a8f3d5c7e214'
down_revision: str | Sequence[str] | None = 'c4d8f2a6b913'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


JOB_ROLES = [
    ('architect', 'Architect', 720),
    ('compliance_specialist', 'Compliance Specialist', 730),
]

job_roles = sa.table(
    "job_roles",
    sa.column("slug", sa.Text),
    sa.column("name", sa.Text),
    sa.column("sort_order", sa.SmallInteger),
)
job_role_tags = sa.table(
    "job_role_tags",
    sa.column("role_slug", sa.Text),
)


def upgrade() -> None:
    """Upgrade schema."""
    op.bulk_insert(
        job_roles,
        [{"slug": s, "name": n, "sort_order": o} for s, n, o in JOB_ROLES],
    )


def downgrade() -> None:
    """Downgrade schema."""
    slugs = [s for s, _, _ in JOB_ROLES]
    op.execute(job_role_tags.delete().where(job_role_tags.c.role_slug.in_(slugs)))
    op.execute(job_roles.delete().where(job_roles.c.slug.in_(slugs)))
