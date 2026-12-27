"""roles for every major

Revision ID: d7e2b9c4a610
Revises: c3f8a1d6e920
Create Date: 2026-12-27 10:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'd7e2b9c4a610'
down_revision: str | Sequence[str] | None = 'c3f8a1d6e920'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


JOB_ROLES = [
    ('customer_service_representative', 'Customer Service Representative', 500),
    ('administrative_assistant', 'Administrative Assistant', 510),
    ('team_manager', 'Team Manager', 520),
    ('consultant', 'Consultant', 530),
    ('attorney', 'Attorney', 540),
    ('paralegal', 'Paralegal', 550),
    ('policy_analyst', 'Policy Analyst', 560),
    ('financial_advisor', 'Financial Advisor', 570),
    ('bank_teller', 'Bank Teller', 580),
    ('insurance_agent', 'Insurance Agent', 590),
    ('it_support_specialist', 'IT Support Specialist', 600),
    ('technician', 'Technician', 610),
    ('healthcare_assistant', 'Healthcare Assistant', 620),
    ('social_worker', 'Social Worker', 630),
    ('writer_editor', 'Writer or Editor', 640),
    ('media_producer', 'Media Producer', 650),
    ('event_planner', 'Event Planner', 660),
    ('property_manager', 'Property Manager', 670),
    ('retail_associate', 'Retail Associate', 680),
    ('food_service_worker', 'Food Service Worker', 690),
    ('warehouse_associate', 'Warehouse Associate', 700),
    ('security_guard', 'Security Guard', 710),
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
