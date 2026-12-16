"""Shared scraper constants used by both the feed import and closure detection."""

# Closing more than this share of published scraped jobs in one run is refused.
MASS_CLOSE_SHARE = 0.5
# ...unless there are this few, as on a first import or a test database.
MASS_CLOSE_FLOOR = 20

# How far back the Jobs page reaches, in days (Raymond, 2026-12-15: "only the
# last 2 weeks jobs"). app/queries/jobs/filters.py shows only these; the
# scraper keeps the same window (scraper/workit_scraper/shortlist.py
# RECENT_DAYS), and the two must match.
RECENT_DAYS = 14
