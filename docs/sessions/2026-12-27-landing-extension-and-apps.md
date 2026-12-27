# Landing page: extension showcase and app pages (2026-12-27)

**Asked:** Raymond found the step cards a copy of the hero's loop, wanted the
extension shown as it looks with its automatic submit, wanted the reviews
centered and moving, and wanted the top bar to lead to the Windows and Mac app,
the mobile app and, as its own tab, the extension.

**Changed:** the loop has five evenly spaced steps, each with a line on what it
does. Raymond liked the sliding panels but not their content, so they now hold
the four features in place of four long sections (`feature-section.tsx`). The
extension section is one compact row, and `/extension` is new. `/download` offered a Mac app that
was never released; it now has the desktop and phone apps.

**Decided:** no stock photos on the reviews. The reviewers are real people, so a
stranger's face beside a real name would mislead. Initials stand in. Add a
photo only when the reviewer sends one and agrees.

**Left:** release 0.17.0 has no desktop files, so the Download buttons work from
the next weekly release on (`docs/releases.md`). The Android and iPhone apps
are in no store, so their buttons open the install steps on GitHub.
