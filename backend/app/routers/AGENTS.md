# Rules for routers

## Vector comparisons

Pass numeric lists or arrays straight to pgvector's SQLAlchemy distance
methods. Do not stringify an embedding: the `VECTOR` bind processor rejects
strings, and recommendations then fail with HTTP 500.

For every other router rule, read `CLAUDE.md` in this folder.
