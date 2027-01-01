"""The US cities within some miles of one, as job postings' location labels name them."""

import math
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import StringConstraints

POINTS_FILE = Path(__file__).resolve().parents[2] / "data" / "us_city_points.tsv"
EARTH_MILES = 3958.8
MAX_MILES = 200
MAX_CITIES = 10
UsCity = Annotated[str, StringConstraints(max_length=100, pattern=r"^[^,;]+, [A-Z]{2}$")]


@lru_cache(maxsize=1)
def _points() -> dict[str, tuple[float, float]]:
    rows = (line.split("\t") for line in POINTS_FILE.read_text(encoding="utf-8").splitlines() if not line.startswith("#"))
    return {label: (math.radians(float(lat)), math.radians(float(lon))) for label, lat, lon in rows}


def _miles(a: tuple[float, float], b: tuple[float, float]) -> float:
    half = math.sin((b[0] - a[0]) / 2) ** 2 + math.cos(a[0]) * math.cos(b[0]) * math.sin((b[1] - a[1]) / 2) ** 2
    return 2 * EARTH_MILES * math.asin(math.sqrt(half))


@lru_cache(maxsize=256)
def cities_near(city: str, miles: int) -> tuple[str, ...]:
    """`city` ("New York, NY") first, then every listed city within `miles` of it."""
    points = _points()
    here = points.get(city)
    if here is None:
        return (city,)
    found = (city, *(label for label, at in points.items() if label != city and _miles(here, at) <= miles))
    return (*found, "New York City, NY") if "New York, NY" in found else found
