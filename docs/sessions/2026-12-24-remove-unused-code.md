# 2026-12-24: unused code removed

Raymond asked to delete unused code. Found with knip (website) and vulture
(Python), then each name was searched for in every tracked file.

Deleted: the landing page's old applications section with its copy and clock,
the home page's version of the pipeline picture with its styles (the sign-in
screens keep theirs), four one-line `components/shadcn/` re-exports, four
glyphs, `DoneIcon`, `pageLabel`, `DEFAULT_AUTO_APPLY`, the unused `updateSkill`,
`deleteSkill` and `getLetter` actions, and `sections_in_order` in a backend
script. The API routes behind those actions stay.

Kept on purpose:

- Next Up, Up Next, Waiting and Live Activity: archived, with notes on how to
  bring them back (`frontend/docs/screens.md`).
- `file_email` in `backend/app/queries/tracker.py`: waits for the Gmail reader.
- Python helpers only tests call (`sync_catalog`, `compute_score`,
  `default_model` and others): removing them means rewriting tests.
- vulture's FastAPI routes, MCP tools and settings: called by name.

The desktop app, extension, phone apps and scraper had nothing worth deleting.
Old merged branches were deleted too, locally and on GitHub.
