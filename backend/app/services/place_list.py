"""
The cities a location box suggests as a student types (GET /places).

The list is data/places.tsv (GeoNames, scripts/build_geonames.py), the file
the location resolver reads. They are suggestions only: a box keeps whatever
the student types. Pure: no database, no network.
"""

from dataclasses import dataclass
from functools import lru_cache

from app.services.education_lists import MIN_QUERY, _rows, _words_lead, fold
from app.services.location_resolver import PLACES_FILE

LIMIT = 8
US_BOOST = 5
_SHOWN = {("US", "New York City"): "New York"}


@dataclass(frozen=True)
class _City:
    label: str
    weight: int
    name: str
    words: tuple[str, ...]
    around: tuple[str, ...]
    aliases: frozenset[str]


@lru_cache(maxsize=1)
def _cities() -> tuple[_City, ...]:
    rows = _rows(PLACES_FILE)
    countries = {row[1]: row[3] for row in rows if row[0] == "country"}
    regions = {(row[1], row[2]): row[3] for row in rows if row[0] == "region"}
    cities = {}
    for row in rows:
        if row[0] != "city":
            continue
        _, country, region, population, name, ascii_name, *alternates = row
        shown = _SHOWN.get((country, name), name)
        label = f"{shown}, {region if country == 'US' else countries.get(country, country)}"
        weight = int(population or 0) * (US_BOOST if country == "US" else 1)
        if label in cities and cities[label].weight >= weight:
            continue
        around = f"{region if country == 'US' else ''} {regions.get((country, region), '')} {countries.get(country, '')}"
        cities[label] = _City(
            label=label,
            weight=weight,
            name=fold(shown),
            words=tuple(fold(f"{shown} {ascii_name}").split()),
            around=tuple(fold(around).split()),
            aliases=frozenset(fold(a) for a in "|".join(alternates).split("|") if a),
        )
    return tuple(sorted(cities.values(), key=lambda c: -c.weight))


def _score(query: str, tokens: list[str], city: _City) -> int | None:
    if city.name == query:
        return 0
    if city.name.startswith(query):
        return 1
    if any(w.startswith(tokens[0]) for w in city.words) and _words_lead(tokens, city.words + city.around):
        return 1 if query.startswith(city.name) else 2
    return 3 if query in city.aliases else None


def search_places(text: str, limit: int = LIMIT) -> list[str]:
    """Up to `limit` places, best first: "Brooklyn, NY", "Paris, France"."""
    query = fold(text)
    if len(query) < MIN_QUERY:
        return []
    tokens = query.split()
    scored = [(score, city) for city in _cities() if (score := _score(query, tokens, city)) is not None]
    scored.sort(key=lambda s: (s[0] > 1, -s[1].weight))
    return [city.label for _, city in scored[:limit]]
