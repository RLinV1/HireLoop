"""Whether two postings are the same job, from their company, title and place.

Used only where no link can be compared: Jobright's list links to jobright.ai,
not to the employer (`lists.py`). A wrong "same" can put a wrong apply link on
a job, so every word that is not known noise parts two titles ("Starship" and
"Starshield", "Associate" and none, "I" and "II"). "Spring" is a season only
beside a year (it is also a Java framework), and "graduate" in an internship's
title is the degree asked for, so it stays a word there. "Engineering" is
"Engineer" only in an internship's title. A length ("4 Months") parts two titles
only when both state one, as a season does.

A title that ends in its own posting's place ("AI Software Engineer (NY)") is the
title without it (`Places.read`). The place then narrows a posting in several, so
"(NY)" and "(SF)" stay two jobs where each lists both cities.

`_NAMES` and `_NAMES_AT` join a company two sources name differently, each pair
read in live data. No rule does it: dropping "Technologies" or "Systems" from
every name would join different companies (Relay, Cook, Odyssey). A name more
than one company has ("Shield") needs its website too.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from typing import NamedTuple

from app.services.location_resolver import LocationResolver, load_gazetteer, normalize

_LEGAL = re.compile(r"^the (?=.)|\b(?:inc|llc|ltd|corp|corporation|co|company|group|plc)\b")
_WHOLE = {
    "boyd group": "boyd group",
    "the boyd group": "boyd group",
    "brunswick group": "brunswick group",
    "andersen corporation": "andersen corporation",
    "andersen corp": "andersen corporation",
    "brain co": "brain co",
    "brain corp": "brain corp",
    "brain corporation": "brain corp",
}
_NAMES = {
    "palantir technologies": "palantir",
    "caci international": "caci",
    "general atomics aeronautical systems": "general atomics",
    "sambanova systems": "sambanova",
    "bmo bank": "bank of montreal",
    "atlantic health system": "atlantic health",
    "woven by toyota": "woven",
    "copart of connecticut": "copart",
    "ferguson enterprises": "ferguson",
    "charles stark draper laboratory": "draper",
    "holmanautogroup": "holman",
}
_NAMES_AT = {
    ("shield", "shield.ai"): "shield ai",
    ("bmo", "bmo.com"): "bank of montreal",
    ("pnc", "pnc.com"): "pnc financial services",
    ("tjx companies", "tjx.com"): "tjx",
    ("jll", "jll.com"): "jones lang lasalle jll",
    ("hub international", "hubinternational.com"): "hub",
    ("davita kidney care", "davita.com"): "davita",
    ("carrier", "corporate.carrier.com"): "carrier global",
    ("sedgwick", "sedgwick.com"): "sedgwick claims management services",
    ("motorola solutions", "motorolasolutions.com"): "motorola",
    ("cable one sparklight careers", "cableone.biz"): "cable one",
    ("dish tv", "dish.com"): "echostar",
    ("boost mobile", "boostmobile.com"): "echostar",
    ("tgg", "tgg-accounting.com"): "tgg accounting",
    ("blueprint", "bpcs.com"): "blueprint technologies",
    ("baker tilly canada", "bakertilly.ca"): "baker tilly",
    ("schweitzer engineering laboratories sel", "selinc.com"): "schweitzer engineering laboratories",
    ("huntington national bank", "huntington.com"): "huntington bancshares",
    ("allstate", "allstate.com"): "allstate insurance",
    ("manulife", "manulife.com"): "manulife financial",
    ("intercom", "intercom.com"): "fin",
    ("alten technology usa", "altenusa.com"): "alten technology",
    ("think academy u s", "thethinkacademy.com"): "think academy international education",
    ("rocket lab", "rocketlabcorp.com"): "rocket lab usa",
    ("parallel", "moveparallel.com"): "parallel systems",
    ("boyd services", "boydgroup.com"): "boyd group",
    ("boyd", "boydgroup.com"): "boyd group",
    ("gerber collision glass", "gerbercollision.com"): "boyd group",
    ("brunswick", "brunswickgroup.com"): "brunswick group",
    ("andersen", "andersenwindows.com"): "andersen corporation",
    ("brain", "brain.co"): "brain co",
    ("brain", "braincorp.com"): "brain corp",
    ("ontic", "ontic.co"): "ontic technologies",
    ("ontic", "ontic.ai"): "ontic technologies",
    ("roadrunner", "roadrunnerwm.com"): "roadrunner recycling",
    ("roadrunner", "rrts.com"): "roadrunner freight",
    ("figure", "figure.com"): "figure lending",
    ("lpl financial", "lpl.com"): "lpl financial holdings",
    ("la z boy incorporated", "la-z-boy.com"): "la z boy",
    ("navy federal credit union", "navyfederal.org"): "navy federal",
    ("wsp in the u s", "wsp.com"): "wsp",
    ("grainger", "grainger.com"): "w w grainger",
    ("hilton", "hilton.com"): "hilton worldwide",
    ("booz allen hamilton", "boozallen.com"): "booz allen",
    ("nestl", "nestle.com"): "nestle",
    ("gallagher", "ajg.com"): "arthur j gallagher",
    ("emerson", "emerson.com"): "emerson electric",
    ("supermicro", "supermicro.com"): "super micro computer",
    ("iff", "iff.com"): "international flavors fragrances",
    ("wm", "wm.com"): "waste management",
    ("kin", "kin.com"): "kin insurance",
    ("health care service", "hcsc.com"): "hcsc",
    ("arbella insurance", "arbella.com"): "arbella",
    ("corning incorporated", "corning.com"): "corning",
    ("barr engineering", "barr.com"): "barr",
    ("icf", "icf.com"): "icf international",
    ("albertsons companies", "albertsonscompanies.com"): "albertsons",
    ("dekalb county government", "dekalbcountyga.gov"): "dekalb county",
    ("dollar tree stores", "dollartree.com"): "dollar tree",
    ("icapital", "icapital.com"): "icapital network",
    ("intermountain health", "intermountainhealthcare.org"): "intermountain healthcare",
    ("securitas security services usa", "securitasinc.com"): "securitas",
    ("teledyne technologies incorporated", "teledyne.com"): "teledyne",
    ("varda space industries", "varda.com"): "varda space",
    ("southwest airline career page", "southwest.com"): "southwest airlines",
    ("n c department of information technology", "it.nc.gov"): "state of north carolina",
    ("state of oklahoma", "oklahoma.gov"): "oklahoma state government",
    ("rsm us llp", "rsmus.com"): "rsm",
    ("patterson companies", "pattersoncompanies.com"): "patterson",
}
_TERM = re.compile(
    r"\b(?:summer|fall|autumn|winter|20[2-3]\d|spring(?= 20[2-3]\d))\b|(?<=\b20[2-3]\d )spring\b"
)
_STYLE = re.compile(r"\b(?:on ?site|hybrid|in office|remote(?! sensing))\b")
_NEW_GRAD = re.compile(
    r"\b(?:(?:new )?(?:college|university) grad(?:uate)?s?|(?:new|recent) grad(?:uate)?s?"
    r"|entry level|early careers?)\b"
)
_GRADUATE = re.compile(r"\bgrad(?:uate)?s?\b")
_INTERN = re.compile(r"\bintern(?:ship)?s?\b")
_COOP = re.compile(r"\bco ?ops?\b")
_LENGTH = re.compile(r"\b(\d{1,2}) ?(month|week)s?\b")
_PROGRAM = re.compile(r"\binternship program\b(?! (?:manag|coordinat|direct|lead|assist|assoc|special|analy))")
_ROMAN = {"i": "1", "ii": "2", "iii": "3"}
_PHD = re.compile(r"\bph\.?d\b")
_LAST_PART = re.compile(r"\s*(?:\(([^()]+)\)|\[([^\[\]]+)\]|\s[-\u2013\u2014|]\s+([^-\u2013\u2014|()]+))\s*$")
_BETWEEN_PLACES = re.compile(r"[;|/\n•]")


_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
_NUMBER = re.compile(r"(?<![0-9a-z])(?:[a-z]{0,3}[-_]?)?(\d{5,}[0-9a-z]*)", re.IGNORECASE)
# Hosts where a posting number is only unique within one company's site.
_PER_SITE = ("myworkdayjobs.com", "oraclecloud.com", "icims.com", "ultipro.com", "bamboohr.com", "csod.com",
             "avature.net", "jibeapply.com", "taleo.net")
_CASED = ("applytojob.com", "jobvite.com")
_WORKDAY = r"_((?:[a-z]{0,3}(?:\d\d|\d{5,})_)?[^/_?#]+?)(?:(?<=\d)(?<!\D\d\d)(?<!\D20\d\d)-\d)?(?:/apply(?:/[^?#]*)?)?/?(?:[?#]|$)"
_NAMED = {
    system: re.compile(pattern, re.IGNORECASE)
    for system, pattern in {
        "adp.com": r"(?:[?&](?:jobId|reqId)=|/job/)(\d+_\d+|\d{10,})",
        "applytojob.com": r"/apply/(?:jobs/details/)?([a-z0-9]{10})(?![a-z0-9])",
        "bamboohr.com": r"/careers/(\d+)",
        "csod.com": r"/requisition/(\d+)",
        "dayforcehcm.com": r"/([^/]+)/[^/]+/jobs/(\d+)",
        "icims.com": r"/jobs/(\d+)",
        "jobvite.com": r"/job/([a-z0-9]+)",
        "myworkdayjobs.com": _WORKDAY,
        "oraclecloud.com": r"/job/([a-z0-9_-]+)",
        "workable.com": r"/j/([a-z0-9]+)",
    }.items()
}
_WORKDAY_SITE = re.compile(r"(wd\d+)\.myworkdaysite\.com(?:/[a-z]{2}-[a-z]{2})?/recruiting/([^/]+)", re.IGNORECASE)


def posting_key(url: str) -> tuple[str, str] | None:
    """(site, posting number) from a link, or None when it names none. The
    same posting behind two link shapes (Ashby's `/application`, Greenhouse's
    two hosts) gets one key."""
    match = re.match(r"https?://([^/?#]+)(.*)", _WORKDAY_SITE.sub(r"\2.\1.myworkdayjobs.com", url), re.IGNORECASE)
    if not match:
        return None
    host, rest = match.group(1).lower().removeprefix("www."), match.group(2)
    system = ".".join(host.split(".")[-2:])
    site = host if system in _PER_SITE else system
    if system in _NAMED:
        if not (named := _NAMED[system].search(rest)):
            return None
        number = "/".join(named.groups())
        return (site, number if system in _CASED else number.lower())
    found = _UUID.findall(rest)
    if found:
        return (site, found[-1].lower())
    numbers = _NUMBER.findall(rest)
    return (site, numbers[-1].lower()) if numbers else None


def norm(text: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def company_key(company: str | None, domain: str | None = None) -> str:
    name = norm(company)
    key = " ".join(_LEGAL.sub("", name).split())
    return (_NAMES_AT.get((key, domain)) or _WHOLE.get(name) or _NAMES.get(key, key)).replace(" ", "")


class Posting(NamedTuple):
    """One posting a board read saw, kept or not (`worker._reader`)."""

    apply_url: str
    title: str
    location: str | None
    posted_at: str | None
    form_url: str | None = None


class BoardPostings(NamedTuple):
    """Everything all of one company's boards listed this round. `windowed`:
    one of them was read only as far as the two-week window (Workday)."""

    postings: list[Posting]
    windowed: bool


@dataclass(frozen=True)
class Title:
    words: tuple[str, ...]
    new_grad: bool
    seasons: frozenset[str]
    years: frozenset[str]
    lengths: frozenset[str] = frozenset()

    def same(self, other: Title, *, any_level: bool = False) -> bool:
        """`any_level` also joins a title that states "new grad" with one that
        states no level: safe only where both are known to be early career."""
        return (
            bool(self.words)
            and self.words == other.words
            and (any_level or self.new_grad == other.new_grad)
            and _meet(self.seasons, other.seasons)
            and _meet(self.years, other.years)
            and _meet(self.lengths, other.lengths)
        )


def _meet(one: frozenset[str], other: frozenset[str]) -> bool:
    return not one or not other or bool(one & other)


@lru_cache(maxsize=50_000)
def read_title(title: str | None, student: bool = False) -> Title:
    """`student`: the posting is known to be an internship whatever its title says."""
    text = re.sub(r"[^a-z0-9+#]+", " ", (title or "").lower()).strip()
    lengths = frozenset(f"{number} {unit}" for number, unit in _LENGTH.findall(text))
    text = _PROGRAM.sub("internship", _LENGTH.sub(" ", text))
    terms = {"fall" if t == "autumn" else t for t in _TERM.findall(text)}
    text = _COOP.sub("coop", _INTERN.sub("intern", _STYLE.sub(" ", _TERM.sub(" ", text))))
    text = " ".join(text.split())
    if student and not re.search(r"\b(?:intern|coop)\b", text):
        text += " intern"
    early = bool(re.search(r"\b(?:intern|coop)\b", text))
    level = _NEW_GRAD if early else _GRADUATE
    bare, found = _NEW_GRAD.subn(" ", text)
    if level is _GRADUATE:
        bare, more = _GRADUATE.subn(" ", bare)
        found += more
    years = frozenset(t for t in terms if t.isdigit())
    words = [_ROMAN.get(w, w) for w in bare.split() if w != "and"]
    if early:
        words = ["engineer" if w == "engineering" else w for w in words if w not in ("intern", "coop")]
        words += sorted({"intern", "coop"} & set(bare.split()))
    return Title(
        words=tuple(sorted(words)),
        new_grad=bool(found),
        seasons=frozenset(terms) - years,
        years=years,
        lengths=lengths,
    )


class Places:
    """Whether two location texts can name one place. A text that names none
    ("3 Locations", empty) can be anywhere."""

    def __init__(self, resolver: LocationResolver) -> None:
        self._resolver = resolver
        self._read: dict[str, list[_Spot]] = {}

    def read(self, title: str | None, location: str | None, student: bool = False) -> tuple[Title, str | None]:
        title = title or ""
        while location and (last := _LAST_PART.search(title)):
            named = _STYLE.sub("", next(part for part in last.groups() if part).lower())
            if _PHD.search(named) or not self._resolver.names_only_places(named):
                break
            there = self._spots(named)
            here = [place for place in _BETWEEN_PLACES.split(location)
                    if any(a.near(b) for a in self._spots(place) for b in there)]
            if not here:
                break
            title, location = title[:last.start()], "; ".join(here)
        return read_title(title, student), location

    def agree(self, one: str | None, other: str | None) -> bool:
        here, there = self._spots(one or ""), self._spots(other or "")
        return not here or not there or any(a.near(b) for a in here for b in there)

    def surely_agree(self, one: str | None, other: str | None) -> bool:
        """`agree`, with a place read in both texts, or both remote. Jobright
        lists US jobs, so "Remote" alone is not "Remote, Canada"."""
        here, there = self._spots(one or ""), self._spots(other or "")
        if here and there:
            return self.agree(one, other)
        remote = "remote" in norm(one).split() and "remote" in norm(other).split()
        named = here or there
        return remote and (not named or any(spot.country == "US" for spot in named))

    def other_town(self, one: str | None, other: str | None) -> bool:
        here, there = self._towns(one or ""), self._towns(other or "")
        return bool(here and there) and not here & there

    def _towns(self, text: str) -> set[str]:
        known, spots = load_gazetteer(), self._spots(text)
        abroad = any(spot.country != "US" for spot in spots)
        firsts = {normalize(segment.split(",")[0]) for segment in _BETWEEN_PLACES.split(text) if "," in segment}
        named = {first for first in firsts
                 if len(first) > 2 and not _STYLE.search(first)
                 and not (known.countries.get(first) if abroad else "US" in known.countries.get(first, ()))
                 and not any(country == "US" for country, _ in known.regions.get(first, ()))}
        return named and named | {normalize(spot.city) for spot in spots if spot.city}

    def _spots(self, text: str) -> list[_Spot]:
        if text not in self._read:
            spots = self._read[text] = []
            for segment in _BETWEEN_PLACES.split(text):
                found = self._resolver.resolve(segment)
                if found.label:
                    spots += [
                        _Spot("US", label[-2:], norm(label[:-4])) for label in found.label.split("; ")
                    ]
                    continue
                for place in found.places:
                    home = place.country == "US"
                    spots.append(_Spot(
                        place.country,
                        (place.state or "").removeprefix("US-") if home else "",
                        "" if home else norm(segment.split(",")[0]),
                        norm(segment),
                    ))
        return self._read[text]


@dataclass(frozen=True)
class _Spot:
    """One place. Abroad the resolver names no city and files most countries as
    "ZZ", so the text's own first name stands in for it."""

    country: str
    state: str
    city: str
    text: str = ""

    def near(self, other: _Spot) -> bool:
        if self.country != other.country:
            return False
        if self.country != "US":
            return f" {self.city} " in f" {other.text} " or f" {other.city} " in f" {self.text} "
        return (not self.state or not other.state or self.state == other.state) and (
            not self.city or not other.city or self.city == other.city
        )
