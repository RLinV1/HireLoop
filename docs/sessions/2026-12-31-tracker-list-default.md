# 2026-12-31: The Tracker opens on the list again

- **Done:** List View is the default again, with its loading state and first place in the switcher. A board card's title takes at most two lines.
- **Decided (Raymond):** the list back as the default, a day after #639 made it the board; less text on the cards. The rest of #639 stays: selecting cards and columns, and Delete at every stage.
- **Decided:** a title over 24 characters that ends in parentheses shows that ending on its own second line (`splitTitle` in `applications/card-title.ts`), because jobs at one company can differ only there. About 24 characters fit in two lines of the narrowest column. The whole title is in the tooltip and the link's name.
- **Kept:** Home's stage links and "no resume recorded" still name `view=list`, so they hold whatever the default is.
- **Apps:** Android and iOS have no native Tracker, and the desktop app shows the website, so none needs a change.
- **Not tested here:** the page in a browser, and the website tour (`frontend/e2e/`), which needs the stack.
- **Known limit:** two endings that start alike, such as "(Consumer & Marketing ...)" and "(Consumer & Community ...)", can still look the same in a narrow column until the pointer is over the card.
