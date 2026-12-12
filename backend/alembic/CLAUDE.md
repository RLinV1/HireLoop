# CLAUDE.md — alembic

Decisions made in this folder and the failure each one prevents. Loads on top
of `../CLAUDE.md` and the repo root's. Read it before you edit `env.py`,
`alembic.ini` or any migration.

Alembic is the **single source of truth for the schema**. The schema notes in
`../../docs/` are design rationale; the database is whatever the migrations
say it is.

## Agents never apply migrations

**Claude and any coding agent never runs `uv run alembic upgrade`, nor
`downgrade`, `stamp`, or anything else that writes to a database.** Write the
migration, check it offline (below), and tell the user to apply it.

- **On the Compose stack** the `migrate` service runs `alembic upgrade head`
  on every `docker compose ... up`, then exits. The API starts only after it
  succeeds. Applying a new migration there means `up -d` again.
- **On a laptop** the user runs `uv run alembic upgrade head` against their own
  Postgres.

## Never run `alembic init` again

It overwrites `env.py` with the stock template. That discards every filter
below, and the next autogenerate proposes dropping `auth.users`.

## The connection URL is not in alembic.ini

`alembic.ini` is committed; the database password is not. `env.py` reads
`DIRECT_URL` through `app.config`. Do not add a `sqlalchemy.url` line: it
would leak the credential and silently override the environment, so
migrations could run somewhere you did not expect.

`DIRECT_URL` is a direct, session-level connection. DDL takes locks and needs
one serial conversation; through a transaction pooler it is unreliable in ways
that do not announce themselves. With no pooler (the Compose stack) it has
the same value as `DATABASE_URL`.

## Why env.py filters schemas

Alembic compares the live database to `Base.metadata` and drops anything the
metadata lacks. On a Supabase database that means the whole platform: `auth`,
`storage`, `realtime`, `vault`. This app did not create them and must never
generate DDL against them.

`include_name` and `include_object` restrict Alembic to `public`. Without them
an autogenerate holds `op.drop_table('objects', schema='storage')` and
`op.drop_table('users', schema='auth')`.

- One table in `Base.metadata` is outside `public` on purpose.
  `app/models/auth_users.py` declares a one-column stub of `auth.users` so
  account tables have a foreign key target. The filters stop autogenerate
  from creating or dropping it. A migration that adds or drops a foreign key
  into `auth` is written by hand (`referent_schema='auth'`).
- The two filters do different jobs: `include_name` stops reflection from
  entering a foreign schema, `include_object` catches what gets through. Both
  allow `public` instead of denying a list, so a schema added later is
  excluded on its own.

## Other settings in env.py

- Each `context.configure` setting has its reason commented in `env.py`
  (`compare_server_default=False` on purpose: Postgres respells defaults and
  reports phantom changes). `configure_context()` serves offline and online
  modes, so add a setting there, not to one path.
- `fileConfig(..., disable_existing_loggers=False)`: the test suite runs
  migrations after the app is imported, and the default would silence every
  existing logger, so `caplog` tests would fail depending on test order.
- `from app import models  # noqa: F401`: a model no import reaches is absent
  from `Base.metadata`, and autogenerate writes a migration dropping its
  table. The `noqa` is load-bearing; do not let a linter remove it.

## Check a migration offline, with no credentials

Offline mode (`--sql`) prints the DDL and never connects. `env.py` still reads
`DIRECT_URL`, so give it any well-formed URL:

```sh
DIRECT_URL=postgresql://x:y@localhost:5432/z uv run alembic upgrade <prev>:head --sql
```

`<prev>` is the revision your migration's `down_revision` names. `alembic
heads` takes the same dummy URL. Read the output for every statement you
expect, especially the ones autogenerate omits (below). This is the check an
agent runs.

## Autogenerate covers about two thirds of this schema

Read every generated migration. Autogenerate does **not** emit:

- `CREATE EXTENSION` (this schema needs `ltree`, `pg_trgm` and `vector`),
- new enum values (`ALTER TYPE ... ADD VALUE`),
- index operator classes (`gin_trgm_ops`),
- anything `ltree` (no native type; it uses a `TypeDecorator`),
- **a `use_alter=True` foreign key**,
- **row-level security**.

`use_alter=True` marks a foreign key in a reference cycle. Autogenerate leaves
it out of `CREATE TABLE` and then emits no `ALTER TABLE` to add it back. The
column and index exist, the constraint silently does not, and `alembic check`
does not see it. `applicant_profiles.default_resume_id` and
`default_built_resume_id` are such cycles; their migrations add the key by
hand at the end of `upgrade()`, and the matching `drop_constraint()` is the
first statement in `downgrade()`. The offline `--sql` check catches a missing
one: if the foreign key is not in the output, it is not in the database.

Extensions install into the `extensions` schema (`pg_trgm`, `vector`), as
Supabase expects. Each such migration runs `CREATE SCHEMA IF NOT EXISTS
extensions` first, so it also works on a plain Postgres, and writes operator
classes and types qualified (`extensions.gin_trgm_ops`,
`extensions.vector(768)`). Follow both for `ltree`. A plain Postgres needs
pgvector installed; use the `pgvector/pgvector` image, not `postgres`.

## Every new table enables RLS

Every `public` table has row-level security enabled with no policies. That
denies all rows to the `anon` and `authenticated` roles, which anyone holding
the public key gets through the data API. FastAPI and Alembic connect as the
owner and bypass RLS.

Autogenerate never emits it, so a migration that creates a table adds it by
hand after `op.create_table()`:

```python
op.execute('ALTER TABLE public.<table> ENABLE ROW LEVEL SECURITY')
```

Use `ENABLE`, never `FORCE`: FORCE applies policies to the owner too and locks
the API out of its own data.

## versions/

One file per migration, `<revision>_<slug>.py`. Commit them: they are the
schema's history. `revision` and `down_revision` form a linked list, which
defines order and what "head" means. `script.py.mako` is the template for
each new file; add imports every migration needs there.

- **`alembic heads` must print exactly one.** Two branches that each add a
  migration off one revision make two heads, and `upgrade head` then fails for
  everyone. Before you merge a branch with a migration, merge the main branch
  into it and run `uv run alembic heads`. Resolve a clash by re-parenting the
  migration that no database has applied yet, or add a merge revision.
  `tests/test_migration_heads.py` fails on two heads and needs no database;
  run it before you push (PRs #31 and #32 left main with two heads, fixed by
  merge revision `5e92876f1097`).
- **Never re-parent a migration someone has applied.** Alembic would treat its
  new parent as applied too and skip it. Add a merge revision with both heads
  as parents instead.
- **Never delete an applied migration.** A database whose `alembic_version`
  names a revision with no file fails every command with `Can't locate
  revision identified by ...`. To undo one: `alembic downgrade`, then delete
  the file, and only if nobody else applied it.
- **Commit the migration file before anyone applies it.** A database that
  holds a revision no committed file defines breaks Alembic for every clone.
- **Do not `stamp` casually.** `alembic stamp <rev> --purge` erases the version
  table without resolving it and touches no schema, so you must make the
  database match what you stamped. Stamp the revision the tables match, never
  one below, or the next `upgrade` runs that migration again and fails with
  `DuplicateTableError`.
- A failed `upgrade` changes nothing: `env.py` runs it in one transaction and
  Postgres rolls DDL back.
- **A new enum value** (`ALTER TYPE ... ADD VALUE`) does not roll back
  cleanly. For a set that will keep growing, prefer a lookup table.
- **A migration that touches data** must also work on an empty database,
  because tests and fresh installs run the whole chain from nothing.

## Trying the chain on a throwaway database

The test suite already runs the whole chain on an empty Postgres for each run
(`../CLAUDE.md`, Tests). To try one by hand, use a disposable container:

```sh
docker run -d --name hireloop-local-db -e POSTGRES_PASSWORD=local -p 54329:5432 pgvector/pgvector:pg15
docker exec hireloop-local-db psql -U postgres -c \
  "CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);"
```

Put the local URL on the Alembic command itself, never in an earlier
`export`:

```sh
DATABASE_URL=postgresql://postgres:local@localhost:54329/postgres \
DIRECT_URL=postgresql://postgres:local@localhost:54329/postgres \
uv run alembic upgrade head
```

An `export` that a failed `&&` chain skipped once let the next command run
against the root `.env`'s database. Print the URL before any command that
writes, and stop if it is not localhost. The stub `auth.users` must exist
first, because a migration points a foreign key at it. Applying the chain is
the user's step, not an agent's.
