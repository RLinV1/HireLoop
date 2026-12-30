# Home page headings loosened (2026-12-30)

Raymond said the home page looks cramped.

- The cause was the headings: letter spacing of -0.03em or tighter almost
  closed the gaps between words. It is now -0.015em to -0.02em with 0.05em of
  extra word spacing (`TYPE` in `(landing)/layout-parts.tsx`).
- The hiring systems section had 32px above and below; its neighbours have
  80px. It now matches.
- Checked by putting the same values on the live page at 360, 768, 1024, 1280
  and 1440px. Not checked in a local build, which this computer is short of
  memory for.
