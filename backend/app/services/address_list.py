import os
import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from functools import lru_cache

import httpx

from app.services.education_lists import DATA, MIN_QUERY, _rows, fold

ZIPS_FILE = DATA / "zips.tsv"
CENSUS_URL = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
LIMIT = 8

_STREET = re.compile(r"\d+(-\d+)?[a-z]?\s+\w{2,}", re.IGNORECASE)
_UNIT = re.compile(r"[\s,]+((apt|apartment|unit|ste|suite|fl|floor|rm|room)\b|#).*$", re.IGNORECASE)
_COUNTY = re.compile(r" (county|parish|borough|census area)$")


@dataclass(frozen=True)
class ZipRow:
    postal_code: str
    city: str
    state: str
    county: str
    city_key: str
    county_key: str


@dataclass(frozen=True)
class AddressSuggestion:
    name: str
    place: str
    fill: dict[str, str | None]


def _city_key(text: str | None) -> str:
    return re.sub(r"^saint ", "st ", fold((text or "").split(",")[0]))


def _county_key(text: str | None) -> str:
    return _COUNTY.sub("", fold(text or ""))


def _zip_key(text: str | None) -> str:
    return re.sub(r"^(\d{5})-\d*$", r"\1", (text or "").strip())


@lru_cache(maxsize=1)
def zip_rows() -> tuple[ZipRow, ...]:
    return tuple(
        ZipRow(code, city, state, county, _city_key(city), _county_key(county))
        for code, city, state, county in _rows(ZIPS_FILE)
    )


def _narrow(rows: Iterable[ZipRow], postal_code: str = "", city: str = "", county: str = "") -> list[ZipRow]:
    return [
        r for r in rows
        if (not postal_code or r.postal_code == postal_code)
        and (not city or r.city_key == city)
        and (not county or r.county_key == county)
    ]


def _fill(rows: list[ZipRow], known: dict[str, str]) -> dict[str, str | None]:
    for key, value in known.items():
        rows = _narrow(rows, **{key: value}) or rows

    def only(values: set[str]) -> str | None:
        return values.pop() if len(values) == 1 else None

    return {
        "postal_code": only({r.postal_code for r in rows}),
        "address_city": only({r.city for r in rows}),
        "county": only({r.county for r in rows}),
    }


def _lead(query: str, name: str) -> int | None:
    if name.startswith(query):
        return 0
    return 1 if f" {query}" in name else None


def _search(
    text: str, known: dict[str, str], key: Callable[[ZipRow], str], shown: Callable[[ZipRow], tuple[str, str]],
) -> list[AddressSuggestion]:
    known = {k: v for k, v in known.items() if v}
    near = _narrow(zip_rows(), **known) if known else []
    if not text and not near:
        return []

    def found(rows: Iterable[ZipRow]) -> dict[tuple[str, str], tuple[int, list[ZipRow]]]:
        groups: dict[tuple[str, str], tuple[int, list[ZipRow]]] = {}
        for r in rows:
            rank = _lead(text, key(r))
            if rank is not None:
                groups.setdefault(shown(r), (rank, []))[1].append(r)
        return groups

    groups = found(near)
    if not groups and len(text) >= MIN_QUERY:
        groups = found(zip_rows())
    best = sorted(groups.items(), key=lambda g: (g[1][0], key(g[1][1][0]) != text, -len(g[1][1]), g[0]))
    return [AddressSuggestion(name, place, _fill(rows, known)) for (name, place), (_, rows) in best[:LIMIT]]


def lookup_on() -> bool:
    return os.environ.get("ADDRESS_LOOKUP", "").strip().lower() not in {"0", "off", "false", "no"}


def _http() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=6)


def _street_case(line: str) -> str:
    return " ".join(w if w in {"NE", "NW", "SE", "SW"} else w.capitalize() for w in line.split())


async def _search_street(typed: str, known: dict[str, str]) -> list[AddressSuggestion]:
    unit = _UNIT.search(typed)
    street = typed[: unit.start()] if unit else typed
    if not lookup_on() or not _STREET.match(street):
        return []
    near = _narrow(zip_rows(), **known) if any(known.values()) else []
    if re.fullmatch(r"\d{5}", known["postal_code"]):
        where = known["postal_code"]
    elif known["city"] and len({r.state for r in near}) == 1:
        where = f"{near[0].city}, {near[0].state}"
    else:
        return []
    try:
        async with _http() as client:
            answer = await client.get(CENSUS_URL, params={
                "address": f"{street}, {where}", "benchmark": "Public_AR_Current", "format": "json"})
            answer.raise_for_status()
            matches = answer.json()["result"]["addressMatches"]
            lines = [(m["matchedAddress"].split(",")[0], m["addressComponents"]["zip"]) for m in matches]
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        return []
    out: dict[tuple[str, str], AddressSuggestion] = {}
    for line, code in lines:
        rows = _narrow(zip_rows(), postal_code=code)
        if not rows or (known["postal_code"] and code != known["postal_code"]):
            continue
        name = _street_case(line) + (f" {unit.group().strip(' ,')}" if unit else "")
        place = f"{rows[0].city}, {rows[0].state} {code}"
        out.setdefault((name, place), AddressSuggestion(name, place, _fill(rows, known)))
    return list(out.values())[:LIMIT]


async def search_address(
    field: str,
    address_line1: str | None = None,
    address_city: str | None = None,
    postal_code: str | None = None,
    county: str | None = None,
) -> list[AddressSuggestion]:
    code, city, area = _zip_key(postal_code), _city_key(address_city), _county_key(county)
    if field == "address_line1":
        return await _search_street(
            (address_line1 or "").strip(), {"postal_code": code, "city": city, "county": area})
    if field == "postal_code":
        return _search(code, {"city": city, "county": area}, lambda r: r.postal_code,
                       lambda r: (r.postal_code, f"{r.city}, {r.state}"))
    if field == "address_city":
        return _search(city, {"postal_code": code, "county": area}, lambda r: r.city_key,
                       lambda r: (r.city, r.state))
    return _search(area, {"postal_code": code, "city": city}, lambda r: r.county_key,
                   lambda r: (r.county, r.state))
