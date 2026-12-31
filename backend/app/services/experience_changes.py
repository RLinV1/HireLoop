import datetime
import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from difflib import SequenceMatcher

from app.schemas.bank import BulletChange, EntryChange, FieldChange, ImportChanges
from app.services.resume_render.fields import dates

SAME_BULLET = 0.5


@dataclass(frozen=True)
class HeldEntry:
    id: uuid.UUID
    owner: uuid.UUID | None
    section: str
    section_name: str | None
    start: str
    created: datetime.datetime
    fields: dict[str, str]
    bullets: list[str]

    @property
    def key(self) -> tuple:
        return (self.section, (self.section_name or "").casefold(),
                self.fields["title"].casefold(), self.fields["organization"].casefold())

    @property
    def content(self) -> tuple:
        return (self.section, self.fields, sorted(self.bullets))


@dataclass(frozen=True)
class HeldSkill:
    id: uuid.UUID
    owner: uuid.UUID | None
    name: str


@dataclass(frozen=True)
class Held:
    entries: list[HeldEntry]
    skills: list[HeldSkill]


def _words(value: object) -> str:
    return " ".join(str(value or "").split())


def _gpa(row) -> str:
    if row.gpa is None:
        return ""
    return f"{float(row.gpa):g}" + (f"/{float(row.gpa_scale):g}" if row.gpa_scale is not None else "")


def held(bank) -> Held:
    names = {s.id: s.name for s in bank.sections}
    return Held(
        entries=[
            HeldEntry(
                id=e.row.id, owner=e.row.resume_id, section=str(e.row.section),
                section_name=names.get(e.row.custom_section_id), start=str(e.row.start_month or ""),
                created=e.row.created_at,
                fields={
                    "title": _words(e.row.title),
                    "organization": _words(e.row.organization),
                    "location": _words(e.row.location),
                    "dates": dates(e.row),
                    "degree": _words(e.row.degree),
                    "field_of_study": _words(e.row.field_of_study),
                    "gpa": _gpa(e.row),
                    "coursework": ", ".join(e.row.coursework or ()),
                    "honors": _words(e.row.honors),
                    "tools": ", ".join(e.row.tools or ()),
                    "issuer": _words(e.row.issuer),
                    "link": _words(e.row.link),
                },
                bullets=[_words(b.text) for b in e.bullets])
            for e in bank.entries
        ],
        skills=[HeldSkill(s.id, s.resume_id, s.name.strip()) for s in bank.skills],
    )


def _identical(new: HeldEntry, old: HeldEntry) -> bool:
    return new.content == old.content


def _same_stint(new: HeldEntry, old: HeldEntry) -> bool:
    return new.key == old.key and new.start == old.start


def _same_role(new: HeldEntry, old: HeldEntry) -> bool:
    return new.key == old.key


def _retitled(new: HeldEntry, old: HeldEntry) -> bool:
    place = new.fields["organization"].casefold()
    return bool(place and new.start) and new.section == old.section and new.start == old.start \
        and place == old.fields["organization"].casefold()


def _pairs(new: Sequence[HeldEntry], old: Sequence[HeldEntry]) -> tuple[dict[uuid.UUID, HeldEntry], list[HeldEntry]]:
    left, pairs = list(old), {}
    for same in (_identical, _same_stint, _same_role, _retitled):
        for entry in new:
            if entry.id in pairs:
                continue
            found = next((o for o in left if same(entry, o)), None)
            if found is None:
                continue
            pairs[entry.id] = found
            left = [o for o in left if o is not found and (o.owner == found.owner or not _same_stint(o, found))]
    return pairs, left


def _bullets(before: Sequence[str], after: Sequence[str]) -> list[BulletChange]:
    gone, new = list(before), []
    for text in after:
        if text in gone:
            gone.remove(text)
        else:
            new.append(text)
    out = []
    for text in new:
        near = max(gone, key=lambda old: _likeness(old, text), default=None)
        if near is not None and _likeness(near, text) >= SAME_BULLET:
            gone.remove(near)
            out.append(BulletChange(before=near, after=text))
        else:
            out.append(BulletChange(after=text))
    return out + [BulletChange(before=text) for text in gone]


def _likeness(one: str, two: str) -> float:
    return SequenceMatcher(None, one.casefold().split(), two.casefold().split(), autojunk=False).ratio()


def _change(kind, entry: HeldEntry, **more) -> EntryChange:
    return EntryChange(
        kind=kind, section=entry.section, section_name=entry.section_name, title=entry.fields["title"],
        organization=entry.fields["organization"] or None, **more)


def changes(before: Held, after: Held, resume_id: uuid.UUID, primary: uuid.UUID | None) -> ImportChanges:
    own = [e for e in before.entries if e.owner == resume_id]
    own_skills = [s for s in before.skills if s.owner == resume_id]
    replaced = bool(own or own_skills)
    old = own if replaced else sorted(
        before.entries, key=lambda e: (primary is not None and e.owner == primary, e.created), reverse=True)
    old_skills = own_skills if replaced else before.skills
    new = [e for e in after.entries if e.owner == resume_id]
    new_skills = [s for s in after.skills if s.owner == resume_id]
    here = {e.id for e in after.entries}
    here_skills = {s.id for s in after.skills}

    pairs, left = _pairs(new, old)
    out = []
    for entry in new:
        was = pairs.get(entry.id)
        if was is None:
            out.append(_change("added", entry))
            continue
        fields = [
            FieldChange(field=name, before=was.fields[name] or None, after=value or None)
            for name, value in entry.fields.items() if value != was.fields[name]
        ]
        bullets = _bullets(was.bullets, entry.bullets)
        if fields or bullets:
            out.append(_change("updated", entry, fields=fields, bullets=bullets, kept=was.id in here))
    out += [_change("removed", e) for e in left if e.id not in here]

    had = {s.name.casefold() for s in old_skills}
    has = {s.name.casefold() for s in new_skills}
    return ImportChanges(
        entries=out,
        skills_added=[s.name for s in new_skills if s.name.casefold() not in had],
        skills_removed=[s.name for s in old_skills if s.id not in here_skills and s.name.casefold() not in has],
    )
