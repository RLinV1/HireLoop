# Profile photo: design

How a profile photo is accepted, stored and served. The exact limits are in
`backend/app/services/avatar.py`. Alembic owns the column.

## Where the bytes live

Storage holds the file, in the private bucket `Avatar`. Postgres holds only
the path.

```
applicant_profiles.avatar_path   '<applicant_id>/<random uuid>.webp'   (nullable)
Storage  Avatar/<applicant_id>/<random uuid>.webp                      (the file)
```

An image is not a `bytea` column, because every `SELECT *` would read it and
every backup would carry it. Resumes follow the same split. The column holds
a path, not a URL, because the bucket is private. Only signed URLs work, and
they expire.

## What is accepted

| Rule | Value | Enforced by |
| --- | --- | --- |
| Formats | JPEG, PNG, WebP | Pillow decodes with only those plugins, from the bytes, never the client's content type |
| Upload size | 5 MB | The router (`MAX_UPLOAD_BYTES`), after `read(limit + 1)` |
| Dimensions | 40 megapixels at most | Checked from the header before any pixel is decoded |

HEIC, GIF and SVG are refused on purpose. Pillow cannot read HEIC without a
plugin. An avatar does not need animation. SVG can carry script.

The pixel cap matters most for safety. File size says nothing about decode
cost: a 94 KB PNG can declare 10000 by 10000 pixels and expand to 100 MB.

## What is stored

Every upload is centre-cropped to a square and re-encoded to a 512 by 512
WebP at quality 82. That is 20 to 60 KB, however large the upload was.
Re-encoding also:

- strips EXIF, including GPS (the orientation is applied to the pixels
  first, so a photo stays upright);
- keeps the ICC colour profile, which holds no personal data;
- guarantees the stored bytes are an image Pillow wrote, so a polyglot file
  cannot survive.

## Lifecycle

- **Upload** (`PUT /applicants/{id}/avatar`): normalize, upload to a new
  random path, lock the profile row, swap the path, commit, then delete the
  old file. A new path per upload avoids stale caches. If the commit fails,
  the new file is deleted. If deleting the old file fails, it is logged and
  left behind. No data is lost.
- **Read** (`GET`): returns a signed URL, or `null` (the frontend then draws
  initials). The API keeps the URL it signed for a path for 50 minutes
  (`SIGNED_URL_KEEP_SECONDS`, per process), so each URL it hands out has
  10 minutes or more left. Signing on every read was slow, and every new URL
  made the browser download the same photo again.
- **Delete** (`DELETE`): clear the column, commit, then remove the file.
- **Delete Account** (`DELETE /auth/me`) removes the user's Storage files
  before the auth user (`docs/auth.md`).

## Who can see it

Any signed-in account can view any applicant's photo. Only upload and delete
are owner-only. Narrow `get_avatar` if that ever needs to change.

## Buckets

The compose stack makes the `Avatar`, `Resume` and `ApplyEngine` buckets in
the `supabase-buckets` step (`selfhost/supabase/create-buckets.mjs`). Buckets
are not schema, so no migration creates them. `Avatar` is private. The API
uploads with the service-role key, so there are no Storage policies.

## The size limit lives in three places

They must agree:

1. `MAX_UPLOAD_BYTES` in `backend/app/services/avatar.py`: the real guard.
2. `MAX_AVATAR_BYTES` in `frontend/src/lib/avatar-rules.ts`: instant
   feedback in the browser.
3. `serverActions.bodySizeLimit` in `frontend/next.config.ts` (`6mb`): it
   must stay above the other two plus multipart overhead. If it drops below,
   Next rejects the request with a generic error before the API's message
   can reach the user.
