import importlib.util
from pathlib import Path

from workit_scraper.providers import PROVIDERS

VERSIONS = Path(__file__).resolve().parent.parent / "alembic" / "versions"


def _migration():
    path = next(VERSIONS.glob("*_refetch_wiped_descriptions.py"))
    spec = importlib.util.spec_from_file_location("refetch_wiped", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_it_resets_every_system_whose_page_is_read():
    assert set(_migration().PAGE_SYSTEMS) == {
        name for name, provider in PROVIDERS.items() if provider.job_url
    }
