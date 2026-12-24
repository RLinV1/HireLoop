"""auto apply settings and ticked consent boxes

`auto_apply_settings`: one row per applicant, written by PUT
/applicants/{id}/auto-apply/settings. No row means the defaults: Auto Apply
submits the forms it fills completely for queued jobs (submit_for_me) and
ticks the terms, privacy and data-processing boxes of those forms
(tick_terms), both on, as Raymond asked (2026-12-23); the website's
experimental swipe deck (swipe_deck) is off until the applicant turns it on.

`job_applications.ticked_consents`: the labels of the consent boxes the
extension ticked on that application's form, so the applicant can see what
was accepted for them. At most 30.

Revision ID: c8e2f4a7b915
Revises: a2f02dd79159
Create Date: 2026-12-23 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c8e2f4a7b915'
down_revision: str | Sequence[str] | None = 'a2f02dd79159'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'auto_apply_settings',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('submit_for_me', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('tick_terms', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('swipe_deck', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id'),
    )
    op.execute('ALTER TABLE public.auto_apply_settings ENABLE ROW LEVEL SECURITY')
    op.add_column(
        'job_applications',
        sa.Column(
            'ticked_consents',
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'::text[]"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        'job_applications_ticked_consents_cap',
        'job_applications',
        'cardinality(ticked_consents) <= 30',
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('job_applications_ticked_consents_cap', 'job_applications', type_='check')
    op.drop_column('job_applications', 'ticked_consents')
    op.drop_table('auto_apply_settings')
