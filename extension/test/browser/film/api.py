import asyncio
import base64
import dataclasses
import datetime as dt
import json
import sys
import time
import uuid
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace as Row

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse, Response, StreamingResponse

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3] / "backend"))

from app.schemas.tailor import TailorReading
from app.services import ats_score, built_resumes, keywords, tailor
from app.services.resume_render import DEFAULT_PAGE, HeaderIdentity, render
from app.services.resume_view import (
    BulletChoice,
    Choices,
    SkillChoice,
    all_chosen,
    build_view,
)

PORT = 18990
SITE = f"http://127.0.0.1:{PORT}"
WEB = "http://localhost:18991"
NOW = dt.datetime.now(dt.UTC)
STORY = json.loads((HERE / "story.json").read_text(encoding="utf-8"))


def ident(kind: int, n: int) -> uuid.UUID:
    return uuid.UUID(f"00000000-0000-4000-8{kind:03d}-{n:012d}")


def month(text):
    return dt.date.fromisoformat(f"{text}-01") if text else None


def ago(hours: float) -> str:
    return (NOW - dt.timedelta(hours=hours)).isoformat()


ME = ident(1, 1)
BASE, TAILORED = ident(2, 1), ident(2, 2)
PERSON = STORY["person"]
IDENTITY = HeaderIdentity(
    name=PERSON["full_name"],
    email=PERSON["email"],
    phone=PERSON["phone_number"],
    links=(
        ("linkedin_url", PERSON["linkedin_url"]),
        ("github_url", PERSON["github_url"]),
    ),
)
PROFILE = {
    "id": str(ME),
    "contact_email": None,
    "middle_name": None,
    "headline": None,
    "portfolio_url": None,
    "other_url": None,
    "resume_header_extra": None,
    "job_alerts_enabled": False,
    **PERSON,
}

ENTRY_FIELDS = (
    "organization",
    "location",
    "end_kind",
    "degree",
    "field_of_study",
    "honors",
    "link",
    "issuer",
)
entries, bullet_n = [], 0
for n, e in enumerate(STORY["entries"], 1):
    row = Row(
        id=ident(3, n),
        section=e["section"],
        title=e["title"],
        custom_section_id=None,
        start_month=month(e.get("start")),
        end_month=month(e.get("end")),
        award_date=None,
        year_only=(),
        gpa=Decimal(e["gpa"]) if "gpa" in e else None,
        gpa_scale=Decimal("4.0") if "gpa" in e else None,
        coursework=e.get("coursework", []),
        tools=e.get("tools", []),
        **{f: e.get(f) for f in ENTRY_FIELDS},
    )
    bullets = []
    for text in e.get("bullets", []):
        bullet_n += 1
        bullets.append(Row(id=ident(4, bullet_n), text=text, position=len(bullets)))
    entries.append(Row(row=row, bullets=bullets))
skills = [
    Row(id=ident(5, n), name=name, group=group)
    for n, (name, group) in enumerate(
        ((s, g) for g, names in STORY["skills"].items() for s in names), 1
    )
]
BANK = Row(entries=entries, skills=skills, sections=[])
BASE_CHOICES = all_chosen(BANK)
BASE_VIEW = build_view(BANK, BASE_CHOICES)

COMPANIES = {c["name"]: c for c in STORY["companies"]}
JOBS = []
for n, j in enumerate(STORY["jobs"], 1):
    c = COMPANIES[j["company"]]
    JOBS.append(
        {
            "id": str(ident(6, n)),
            "title": j["title"],
            "company": j["company"],
            "apply_url": f"{SITE}/{c['slug']}/apply?job={n}",
            "form_url": f"{SITE}/{c['slug']}/apply?job={n}",
            "experience_level": j.get("level", "new_grad"),
            "work_style": j["style"],
            "location": j["place"],
            "location_label": j["place"],
            "posted_at": ago(j["hours"]),
            "logo_url": None,
            "company_domain": f"{c['slug']}.example",
            "job_type": j.get("type", "full_time"),
            "salary": None,
            "salary_min": j["pay"][0],
            "salary_max": j["pay"][1],
            "salary_currency": "USD",
            "salary_period": j.get("per", "year"),
            "min_years_experience": None,
            "start_term": None,
            "description": j.get("description", c["about"]),
            "sponsorship": None,
            "auto_apply": True,
            "source": None,
            "match": j["match"],
            "highlights": [
                {"text": t, "detail": None, "met": met} for t, met in j["why"]
            ],
        }
    )
JOB = {j["id"]: j for j in JOBS}
TARGET = JOBS[0]
FOUND = ats_score.posting_keywords(
    TARGET["title"], TARGET["description"], TARGET["company"]
)


def first_stages() -> dict:
    return {JOBS[a["job"] - 1]["id"]: dict(a) for a in STORY["tracker"]}


STAGES = first_stages()
STATE = {"tailored": None}


def tailor_run(picked: list[str]) -> dict:
    matched, missing = keywords.match(BASE_VIEW, FOUND)
    picked = [k.keyword for k in missing if k.keyword in picked]
    handles = {str(i): h for h, i in tailor.handles(BASE_VIEW).items()}
    said = {b.text: b.id for e in entries for b in e.bullets}
    reading = TailorReading.model_validate(
        {
            "rewords": [
                {"bullet": handles[str(said[r["from"]])], "text": r["to"]}
                for r in STORY["rewords"]
            ],
            "placements": [
                {"skill": s, "group": STORY["placements"].get(s)} for s in picked
            ],
        }
    )
    known = tailor.known(BASE_VIEW, picked, matched)
    changes, dropped = tailor.propose(BANK, BASE_VIEW, reading, {}, FOUND, known)
    placed = tailor.place_skills(BASE_VIEW, picked, reading.placements)
    variants = {
        c.bullet_id: ident(7, n) for n, c in enumerate(changes, 1) if c.kind == "reword"
    }
    choices = tailor.with_changes(BANK, BASE_CHOICES, changes, variants)
    new = {p.name: ident(8, n) for n, p in enumerate(placed, 1) if p.skill_id is None}
    bank = Row(
        entries=entries,
        sections=[],
        skills=skills
        + [
            Row(id=new[p.name], name=p.name, group=p.group)
            for p in placed
            if p.name in new
        ],
    )
    shown = dict(choices.skills)
    for i, name in enumerate(new):
        shown[new[name]] = SkillChoice(position=100 + i)
    texts = {c.bullet_id: c.text for c in changes if c.kind == "reword"}
    shown_bullets = {
        i: dataclasses.replace(
            c, text=texts.get(i, c.text), variant_id=variants.get(i, c.variant_id)
        )
        if isinstance(c, BulletChoice)
        else c
        for i, c in choices.bullets.items()
    }
    choices = Choices(choices.entries, shown_bullets, shown)
    view = build_view(bank, choices)
    after_matched, after_missing = keywords.match(view, FOUND)
    STATE["tailored"] = Row(
        bank=bank,
        choices=choices,
        view=view,
        variants={variants[i]: (i, t) for i, t in texts.items()},
    )
    print(
        f"# tailored: {len(changes)} changes, {dropped} dropped, {len(matched)} to {len(after_matched)} keywords",
        flush=True,
    )
    return {
        "resume": built(TAILORED),
        "weak_match": False,
        "matched": dump(matched),
        "missing": dump(missing),
        "after_matched": dump(after_matched),
        "after_missing": dump(after_missing),
        "dropped": dropped,
        "uses_left": 20,
        "edits": dump(
            tailor.edits(BASE_VIEW, BASE_CHOICES, changes, variants, placed, new)
        ),
    }


def dump(models) -> list[dict]:
    return [m.model_dump(mode="json") for m in models]


def held(resume_id: str):
    if resume_id == str(TAILORED) and STATE["tailored"]:
        return STATE["tailored"]
    return Row(bank=BANK, choices=BASE_CHOICES, view=BASE_VIEW, variants={})


def built(resume_id: uuid.UUID) -> dict:
    mine = resume_id == TAILORED
    return {
        "id": str(resume_id),
        "name": STORY["resume_names"][1 if mine else 0],
        "template": "jakes",
        "job_posting_id": TARGET["id"] if mine else None,
        "is_default": not mine,
        "created_at": ago(0.05 if mine else 300),
        "edited_at": ago(0.05 if mine else 40),
        "posting_closed": False,
        "posting_title": TARGET["title"] if mine else None,
        "posting_company": TARGET["company"] if mine else None,
        "posting_logo_url": None,
        "posting_company_domain": TARGET["company_domain"] if mine else None,
    }


def resumes() -> list[dict]:
    return ([built(TAILORED)] if STATE["tailored"] else []) + [built(BASE)]


def bank_json(resume_id: str | None) -> dict:
    bank = held(resume_id or "").bank
    ids = [r["id"] for r in resumes()]
    out = []
    for e in bank.entries:
        r = vars(e.row)
        out.append(
            {
                **{
                    k: r[k]
                    for k in (
                        "section",
                        "title",
                        "custom_section_id",
                        "coursework",
                        "tools",
                        *ENTRY_FIELDS,
                    )
                },
                "id": str(r["id"]),
                "start_month": r["start_month"] and r["start_month"].isoformat()[:7],
                "end_month": r["end_month"] and r["end_month"].isoformat()[:7],
                "award_date": None,
                "year_only": [],
                "gpa": r["gpa"] and float(r["gpa"]),
                "gpa_scale": r["gpa_scale"] and float(r["gpa_scale"]),
                "resume_ids": ids,
                "copy_group": str(r["id"]),
                "bullets": [
                    {"id": str(b.id), "position": b.position, "text": b.text}
                    for b in e.bullets
                ],
            }
        )
    return {
        "entries": out,
        "sections": [],
        "skills": [
            {"id": str(s.id), "name": s.name, "group": s.group, "resume_ids": ids}
            for s in bank.skills
        ],
        "resumes": [
            {
                "id": r["id"],
                "kind": "tailored" if r["job_posting_id"] else "base",
                "name": r["name"],
                "posting": None,
                "primary": r["is_default"],
                "created_at": r["created_at"],
                "edited_at": r["edited_at"],
            }
            for r in resumes()
        ],
    }


def choices_json(resume_id: str) -> dict:
    h = held(resume_id)
    rows = lambda key, items: [
        {
            key: str(i),
            **{
                k: str(v) if isinstance(v, uuid.UUID) else v
                for k, v in dataclasses.asdict(c).items()
            },
        }
        for i, c in items.items()
    ]
    return {
        "entries": rows("entry_id", h.choices.entries),
        "bullets": rows("bullet_id", h.choices.bullets),
        "skills": rows("skill_id", h.choices.skills),
        "variants": [
            {
                "id": str(v),
                "bullet_id": str(b),
                "text": t,
                "job_posting_id": TARGET["id"],
                "local": False,
            }
            for v, (b, t) in h.variants.items()
        ],
    }


def render_json(resume_id: str) -> dict:
    r = render(held(resume_id).view, IDENTITY, "jakes", DEFAULT_PAGE)
    name = built(uuid.UUID(resume_id))["name"]
    return {
        "pdf": base64.b64encode(r.pdf).decode(),
        "file_name": built_resumes.file_name(name, "pdf"),
        "page_count": r.page_count,
        "lines_over": r.lines_over,
        "missing_characters": list(r.missing_characters),
        "boxes": [vars(b) for b in r.boxes],
        "template": "jakes",
        "page_settings": dataclasses.asdict(DEFAULT_PAGE),
        "identity": {
            "name": IDENTITY.name,
            "email": IDENTITY.email,
            "phone": IDENTITY.phone,
            "links": IDENTITY.links,
            "us_citizen": False,
            "location": None,
            "extra": None,
        },
        "wrapped_line": r.wrapped_line,
        "points": [vars(p) for p in r.points],
        "area": vars(r.area) if r.area else None,
        "shrinks": [vars(s) for s in r.shrinks],
    }


def score_json(resume_id: str) -> dict:
    text = ats_score.from_view(
        held(resume_id).view, email=IDENTITY.email, phone=IDENTITY.phone
    )
    report = ats_score.score(text, TARGET["title"], FOUND)
    return {
        "score": report.score,
        "resume_kind": "built",
        "resume_id": resume_id,
        "resume_name": built(uuid.UUID(resume_id))["name"],
        "job_posting_id": TARGET["id"],
        "job_title": TARGET["title"],
        "checks": [vars(c) for c in report.checks],
        "keywords": [vars(k) for k in report.keywords],
        "keywords_from": "rules",
        "suggestions": [{**vars(s), "by": "rules"} for s in report.suggestions],
        "refined": False,
        "refine_note": None,
    }


def application(job_id: str) -> dict:
    a = STAGES[job_id]
    applied = a["stage"] in ("applied", "interviewing", "offer", "rejected")
    return {
        "job_id": job_id,
        "job": JOB[job_id],
        "stage": a["stage"],
        "added_at": ago(a.get("days", 1) * 24 + 2),
        "applied_at": ago(a.get("days", 0) * 24) if applied else None,
        "open": True,
        "match": JOB[job_id]["match"],
        "highlights": JOB[job_id]["highlights"],
        "sent_resume": None,
        "apply_by": None,
        "closes_at": None,
    }


def resume_options(page_url: str) -> dict:
    tailored_page = "job=1" in page_url
    options = [
        {
            "kind": "built",
            "id": r["id"],
            "name": r["name"],
            "starred": r["is_default"],
            "tailored_here": bool(r["job_posting_id"]) and tailored_page,
            "view_url": f"{WEB}/resumes/{r['id']}",
        }
        for r in resumes()
    ]
    picked = next((o for o in options if o["tailored_here"]), options[-1])
    return {
        "resumes": options,
        "picked": picked,
        "job_posting_id": TARGET["id"] if tailored_page else None,
    }


app = FastAPI()
USER = {
    "id": str(ME),
    "aud": "authenticated",
    "role": "authenticated",
    "email": PERSON["email"],
    "app_metadata": {
        "account_type": "applicant",
        "provider": "email",
        "providers": ["email"],
    },
    "user_metadata": {},
    "identities": [],
    "created_at": ago(900),
}


def token() -> str:
    part = lambda d: (
        base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    )
    body = {
        "sub": str(ME),
        "exp": int(time.time()) + 86400,
        "iat": int(time.time()),
        "role": "authenticated",
        "email": PERSON["email"],
        "app_metadata": USER["app_metadata"],
        "aud": "authenticated",
    }
    return f"{part({'alg': 'HS256', 'typ': 'JWT'})}.{part(body)}.c3RhbmQtaW4"


def session() -> dict:
    return {
        "access_token": token(),
        "refresh_token": "stand-in",
        "token_type": "bearer",
        "expires_in": 86400,
        "expires_at": int(time.time()) + 86400,
        "user": USER,
        "email": PERSON["email"],
    }


@app.get("/film/session")
def film_session():
    return session()


@app.post("/film/state")
async def film_state(request: Request):
    body = await request.json()
    if "tailored" in body:
        STATE["tailored"] = None
        if body["tailored"]:
            tailor_run(STORY["picked"])
    if "stages" in body:
        STAGES.clear()
        STAGES.update(first_stages())
    for job, stage in body.get("stages", {}).items():
        STAGES.setdefault(JOBS[int(job) - 1]["id"], {})["stage"] = stage
    return {
        "base": score_json(str(BASE))["score"],
        "tailored": score_json(str(TAILORED))["score"] if STATE["tailored"] else None,
        "target": TARGET["id"],
        "resume": str(TAILORED),
        "base_resume": str(BASE),
        "jobs": [j["id"] for j in JOBS],
    }


@app.get("/auth/v1/user")
def auth_user():
    return USER


@app.get("/auth/me")
def me():
    return {
        "id": str(ME),
        "email": PERSON["email"],
        "full_name": PERSON["full_name"],
        "account_type": "applicant",
        "onboarding_completed": True,
        "company_id": None,
    }


@app.get("/company-logos/{domain}")
def logo(domain: str):
    c = next(c for c in STORY["companies"] if domain.startswith(c["slug"]))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="{c["color"]}"/>{c["mark"]}</svg>'
    return Response(svg, media_type="image/svg+xml")


@app.get("/{slug}/apply")
def apply_page(slug: str, job: int = 1):
    j = STORY["jobs"][job - 1]
    c = COMPANIES[j["company"]]
    page = (HERE / "apply.html").read_text(encoding="utf-8")
    for key, value in {
        "TITLE": j["title"],
        "COMPANY": j["company"],
        "COLOR": c["color"],
        "MARK": c["mark"],
        "PLACE": j["place"],
        "STYLE": j["style"].title().replace("Onsite", "On-site"),
        "ABOUT": c["about"],
        "QUESTION": c["question"],
    }.items():
        page = page.replace(f"[[{key}]]", value)
    return HTMLResponse(page)


@app.get("/jobs")
def jobs():
    return JOBS


@app.get("/jobs/count")
def job_count():
    return {"jobs": len(JOBS)}


@app.get("/jobs/locations")
def locations():
    return []


@app.get("/jobs/facets")
def facets():
    return {}


@app.get("/jobs/recommended/{_id}")
def recommended():
    return sorted(JOBS, key=lambda j: -j["match"])


@app.get("/jobs/{job_id}")
def job(job_id: str):
    return JOB[job_id]


@app.get("/jobs/{job_id}/match")
def job_match(job_id: str):
    return {"match": JOB[job_id]["match"], "highlights": JOB[job_id]["highlights"]}


@app.get("/jobs/{job_id}/applied")
def job_applied(job_id: str):
    a = STAGES.get(job_id)
    return {"applied_at": application(job_id)["applied_at"] if a else None}


@app.get("/autofill/config")
def config():
    return {
        "service": "workit-autofill",
        "version": 1,
        "web_url": WEB,
        "sign_in": ["password"],
    }


@app.post("/autofill/session")
def helper_session():
    return session()


@app.get("/autofill/me")
def helper_me(page_url: str = ""):
    picked = resume_options(page_url)["picked"]
    return {
        "applicant_id": str(ME),
        "profile": PROFILE,
        "answers": STORY["answers"],
        "bank": bank_json(picked["id"]),
        "resume": {
            "id": picked["id"],
            "kind": "built",
            "filename": f"{picked['name']}.pdf",
            "is_default": True,
        },
        "web_url": WEB,
        "from_resume": [],
        "bank_from_resume": True,
    }


@app.get("/autofill/ai")
def helper_ai():
    return {
        "writer": "local",
        "local": True,
        "claude": False,
        "drafts_left": 50,
        "api_key": None,
        "hosted": False,
    }


@app.post("/autofill/draft")
async def draft():
    await asyncio.sleep(1.2)
    return {
        "answer": STORY["draft"],
        "missing": [],
        "placeholders": [],
        "uses_left": 49,
    }


@app.get("/autofill/resumes")
def helper_resumes(page_url: str = ""):
    return resume_options(page_url)


@app.get("/autofill/resumes/built/{resume_id}/file")
def helper_file(resume_id: str):
    r = render_json(resume_id)
    return Response(
        base64.b64decode(r["pdf"]),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{r["file_name"]}"'},
    )


@app.post("/autofill/ats-score")
async def helper_score(request: Request):
    body = await request.json()
    return score_json(
        body.get("built_resume_id") or body.get("resume_id") or resumes()[0]["id"]
    )


@app.get("/site-accounts/sign-in")
def site_accounts():
    return []


A = "/applicants/{_id}"


@app.get(A + "/built-resumes")
def built_list():
    return resumes()


@app.get(A + "/built-resumes/{resume_id}/render")
def built_render(resume_id: str):
    return render_json(resume_id)


@app.get(A + "/built-resumes/{resume_id}/choices")
def built_choices(resume_id: str):
    return choices_json(resume_id)


@app.get(A + "/built-resumes/{resume_id}/changed-at")
def changed_at():
    return {"changed_at": ago(1), "now": ago(0)}


@app.get(A + "/bank")
def bank(built_resume_id: str | None = None):
    return bank_json(built_resume_id)


@app.get(A + "/profile")
def profile():
    return PROFILE


@app.get(A + "/preferences")
def preferences():
    return {}


@app.get(A + "/notifications")
def notifications():
    return {"notifications": [], "unread_count": 0}


@app.post(A + "/ats-score")
async def ats(request: Request):
    return score_json((await request.json()).get("built_resume_id") or str(BASE))


@app.post(A + "/tailor/match")
def tailor_match():
    matched, missing = keywords.match(BASE_VIEW, FOUND)
    return {
        "job_posting_id": TARGET["id"],
        "tailored_resume_id": None,
        "weak_match": False,
        "matched": dump(matched),
        "missing": dump(missing),
        "in_experiences": [],
    }


@app.post(A + "/tailor/stream")
async def tailor_stream(request: Request):
    picked = (await request.json())["skills"]

    async def lines():
        for phase, wait in (("asking", 2.5), ("generating", 1.2)):
            yield json.dumps({"type": "phase", "phase": phase}) + "\n"
            await asyncio.sleep(wait)
        yield json.dumps({"type": "done", "result": tailor_run(picked)}) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")


@app.get(A + "/applications")
def applications(request: Request):
    stages = request.query_params.getlist("stage")
    return [
        application(i) for i, a in STAGES.items() if not stages or a["stage"] in stages
    ]


@app.get(A + "/applications/next")
def next_application(request: Request):
    skip, only = (
        request.query_params.getlist("skip"),
        request.query_params.getlist("only"),
    )
    return next(
        (
            application(i)
            for i, a in STAGES.items()
            if i not in skip and a["stage"] == "queued" and (not only or i in only)
        ),
        None,
    )


@app.get(A + "/applications/{job_id}")
def one_application(job_id: str):
    return (
        application(job_id)
        if job_id in STAGES
        else JSONResponse({"detail": "Not Found"}, 404)
    )


@app.post(A + "/applications")
async def add_application(request: Request):
    job_id = (await request.json())["job_id"]
    STAGES[job_id] = {"stage": "queued", "days": 0}
    return application(job_id)


@app.put(A + "/applications/{job_id}/fill")
async def fill(job_id: str, request: Request):
    state = (await request.json())["state"]
    STAGES[job_id]["stage"] = "queued" if state == "ready" else "needs_you"
    return {"stage": STAGES[job_id]["stage"]}


@app.put(A + "/applications/{job_id}/sent")
def sent():
    return Response(status_code=204)


@app.post(A + "/applications/{job_id}/finish")
async def finish(job_id: str, request: Request):
    outcome = (await request.json())["outcome"]
    STAGES[job_id].update(stage={"submitted": "applied"}.get(outcome, outcome), days=0)
    return application(job_id)


@app.get(A + "/{rest:path}")
def empty(rest: str):
    print(f"# empty answer for {rest}", flush=True)
    return []


if __name__ == "__main__":
    if "--check" in sys.argv:
        before = score_json(str(BASE))
        result = tailor_run(STORY["picked"])
        after = score_json(str(TAILORED))
        print("found", [(k.keyword, k.kind) for k in FOUND])
        print(
            "base",
            before["score"],
            [
                (c["id"], round(c["points"], 1), c["max"], c["detail"])
                for c in before["checks"]
            ],
        )
        print(
            "tailored",
            after["score"],
            [
                (c["id"], round(c["points"], 1), c["max"], c["detail"])
                for c in after["checks"]
            ],
        )
        print("missing after", [k["keyword"] for k in result["after_missing"]])
        assert result["dropped"] == 0, "a wording broke the truth rule"
        assert after["score"] > before["score"]
        assert render_json(str(TAILORED))["page_count"] == 1
    else:
        uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
