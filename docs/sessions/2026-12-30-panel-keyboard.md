# 2026-12-30: Keyboard control of the extension's panel

What changed (issues 568 and 573): Escape folds the panel on the page, and a new `toggle-panel` command opens or closes HireLoop.

Decisions: no suggested keys, since Chrome allows few and a clash with a site's own keys is likely. The side panel closes itself on a message, because Chrome tells an extension whether the panel is open only from version 141 and HireLoop supports 116.

Left: the command was tested in Node only, not pressed in a real Chrome: Playwright can't press an extension's command.
