# HireLoop backend

The Python API (FastAPI, SQLAlchemy, Alembic) behind HireLoop.

Run it from this folder:

```sh
uv sync
uv run uvicorn app.main:app --reload    # http://localhost:8000
uv run pytest
```

It needs a Postgres with pgvector and a Supabase-compatible auth service. The
easiest way to get both is the Docker Compose stack in
[`../selfhost/README.md`](../selfhost/README.md), which also runs the API.
For a standalone API, install LibreOffice Writer and put `soffice` on PATH
to enable Word resume uploads. The Compose API image includes it.

Rules, commands, settings and the design notes are in
[`CLAUDE.md`](CLAUDE.md). Migration rules are in
[`alembic/CLAUDE.md`](alembic/CLAUDE.md).
