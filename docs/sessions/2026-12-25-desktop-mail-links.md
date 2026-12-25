# Desktop: email links open the mail app

Issue #355. `isMailLink` (`desktop/src/core/web-address.ts`) lets a `mailto:`
link with only to, cc, bcc, subject and body fields through to the system's
mail app. Some mail apps honour an `attach` field, so a link that names a file
stays blocked, as does every other scheme.

Left: nothing.
