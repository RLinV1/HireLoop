# 2026-12-23: the Tracker board scrolls, with smaller cards

- Raymond could not scroll the board, found its cards too big and did not want a stage menu on each.
- Cause, measured on the running app: `overscroll-behavior: none` on every scroll box (`shared-ui/base.css`). A box that scrolls only sideways took the wheel and did nothing with it. Setting `overscroll-behavior-y: auto` on the live page made it scroll.
- The rule is fixed for every sideways scroller, tables included. The main tables name `@2xl/main:overflow-y-auto`, so the rule matches the whole class word (`~=`): a part match left them out on narrow windows. A utility class on the board alone would lose to that unlayered rule.
- The stage menu stays on touch screens, where a card can't be dragged.
