"""type untyped postings

A posting got its job type only once its own page was read, so one whose
title says "Intern" was missing from the Internship filter until then, or was
stored as full-time when its page said so. This gives the stored postings the
type the scraper now saves: internship from the title, else full-time where
nothing else was read. Data only.

Revision ID: d3e8b7c1f460
Revises: a2f02dd79159
Create Date: 2026-12-23 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'd3e8b7c1f460'
down_revision: str | Sequence[str] | None = 'a2f02dd79159'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

INTERN = (
    r"\m(intern|interns|internship|internships|co-?op|working students?|student workers?)\M"
    r"|\mwerkstudent|^(?=.*\msummer\M)(?=.*\manalysts?\M)"
)
AUDIENCE = (
    r"\m(intern|internship)s?\s+(recruit|relations|outreach|hiring|lead|ambassador"
    r"|program(me)?s?\s+(manager|lead|coordinator|specialist|partner))"
)
SCRAPED = "company_id IS NULL AND added_by_student = FALSE AND status = 'published'"


def upgrade() -> None:
    """Upgrade schema."""
    op.execute(sa.text(f"""
        UPDATE job_postings
        SET job_type = 'internship', experience_level = 'student', updated_at = now()
        WHERE {SCRAPED}
          AND title ~* '{INTERN}' AND title !~* '{AUDIENCE}'
          AND (job_type IS DISTINCT FROM 'internship' OR experience_level IS DISTINCT FROM 'student')
    """))
    op.execute(sa.text(f"""
        UPDATE job_postings
        SET job_type = 'full_time',
            experience_level = COALESCE(experience_level, 'new_grad'),
            updated_at = now()
        WHERE {SCRAPED} AND job_type IS NULL
    """))


def downgrade() -> None:
    """Downgrade schema."""
