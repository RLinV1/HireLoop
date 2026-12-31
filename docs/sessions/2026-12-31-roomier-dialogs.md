# Roomier dialogs

Raymond: "looks too compact and a lot of the other cards in the app are like that please fix it."

- `shared-ui/dialog.tsx` sets one padding, `--dialog-pad`: 24px, 20px on a phone. It was 16px. The body, the footer and the scrollbar room follow it.
- 20px between a dialog's parts, 12px between its buttons, and 448px wide by default (was 384px).
- Dialogs that set their own padding (New Resume, the experience editor, Settings) are as they were.
- Looked at a delete question and Add Job with made-up data. The other dialogs were not opened one by one.
