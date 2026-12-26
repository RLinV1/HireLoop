# Dependabot alerts

41 alerts were open. 40 were in `frontend/package-lock.json`, all development
tools. One lockfile update clears them, in place of Dependabot's ten pull
requests (#394 to #403), which all change that one file and would have
conflicted with each other. `shadcn` 4.24 no longer brings in Express, so about 70 packages went.

The 41st is Pillow (`backend/uv.lock`): a crash in `ImageMath`. 13.0.0 is the
newest version and has no fix. HireLoop never uses `ImageMath`; it uses `Image`
and `ImageOps` only. Update Pillow when a fixed version is out.
