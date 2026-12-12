"""Company logos in the stack: each board's logo once, each website's icon cached

The Jobs page showed no logos in HireLoop: the stack's scrape cycle never read a
board's logo page (`job_postings.company_logo_url` and `company_domain` stayed
NULL), and the inherited fallbacks were Brandfetch (off without a client ID)
and Google's favicon service.

- `scraper_schedules.logo_url`, `website`, `logo_read_at`: what the `jobs`
  service read off a board's page, once per board (`logo_read_at` set means
  read, with or without a logo).
- `company_logos`: each company website's own icon, read once by the API and
  served from here, so no browser asks a third party for a logo. RLS on with
  no policies, like every table.

Revision ID: e4b7c2a9d1f3
Revises: 5e92876f1097
Create Date: 2026-12-12 00:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e4b7c2a9d1f3'
down_revision: Union[str, Sequence[str], None] = '5e92876f1097'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('scraper_schedules', sa.Column('logo_url', sa.Text(), nullable=True))
    op.add_column('scraper_schedules', sa.Column('website', sa.Text(), nullable=True))
    op.add_column(
        'scraper_schedules',
        sa.Column('logo_read_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        'company_logos',
        sa.Column('domain', sa.Text(), nullable=False),
        sa.Column('content', sa.LargeBinary(), nullable=True),
        sa.Column('content_type', sa.Text(), nullable=True),
        sa.Column(
            'fetched_at', sa.DateTime(timezone=True),
            server_default=sa.text('now()'), nullable=False,
        ),
        sa.PrimaryKeyConstraint('domain'),
    )
    op.execute('ALTER TABLE public.company_logos ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('company_logos')
    op.drop_column('scraper_schedules', 'logo_read_at')
    op.drop_column('scraper_schedules', 'website')
    op.drop_column('scraper_schedules', 'logo_url')
