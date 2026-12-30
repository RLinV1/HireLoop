# 2026-12-30: Title Case labels and a dark-mode underline

What changed: "Create your account" (landing) and "Search resumes" (three resume pickers) are Title Case, per frontend/CLAUDE.md; the landing page's two sign-up links underline with `decoration-ink-meta/50` in place of `decoration-slate-300`, which stayed light in the dark theme.

Left: the "Resume name" accessible names are lowercase too; tests find them case-insensitively, so they can change in a later copy pass.
