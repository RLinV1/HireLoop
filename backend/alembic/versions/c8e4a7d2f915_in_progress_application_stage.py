"""in_progress application stage

The stage of an application whose form the applicant started (pressed Fill)
and has not submitted: before applied, on the Applications Tracker like
saved. The extension sets it through POST /jobs/added-by-link with
"started": true.

Apply it before the deploy that writes it: it only adds an enum value, so
the code running before it never meets it, while the new code's Applied
button, Auto Apply queue and list answer 500 without it.

Revision ID: c8e4a7d2f915
Revises: b9d2f4a6c813
Create Date: 2026-12-15 10:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c8e4a7d2f915'
down_revision: str | Sequence[str] | None = 'b9d2f4a6c813'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    # Autogenerate never emits enum values (alembic/CLAUDE.md). ADD VALUE runs
    # outside the migration's transaction, as a7d3e5f1c2b4's does.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE application_stage ADD VALUE IF NOT EXISTS 'in_progress'")


def downgrade() -> None:
    """Downgrade schema.

    Postgres can't drop an enum value, so application_stage is rebuilt
    without it, as a7d3e5f1c2b4's downgrade does. An in_progress application
    goes back to saved, which it was before the form was started.
    """
    op.execute("UPDATE job_applications SET stage = 'saved', applied_at = NULL WHERE stage = 'in_progress'")
    op.drop_constraint('job_applications_applied_dated', 'job_applications', type_='check')
    op.execute("ALTER TABLE job_applications ALTER COLUMN stage DROP DEFAULT")
    op.execute("ALTER TYPE application_stage RENAME TO application_stage_old")
    op.execute(
        "CREATE TYPE application_stage AS ENUM "
        "('queued', 'needs_you', 'skipped', 'applied', 'saved', 'interviewing', 'offer', 'rejected')"
    )
    op.execute(
        "ALTER TABLE job_applications ALTER COLUMN stage TYPE application_stage "
        "USING stage::text::application_stage"
    )
    op.execute("DROP TYPE application_stage_old")
    op.execute("ALTER TABLE job_applications ALTER COLUMN stage SET DEFAULT 'applied'")
    op.create_check_constraint(
        'job_applications_applied_dated', 'job_applications',
        "stage <> 'applied' OR applied_at IS NOT NULL",
    )
