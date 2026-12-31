# Account setting in the extension (2026-12-30)

- Raymond asked for a setting in the extension to create accounts and sign in by itself, in general.
- The panel's Settings now shows Create Accounts and Sign In for Me. It is the website's Create Accounts for Me, so there is one choice, not two.
- Sign In is now pressed in any tab the person pressed Fill in, not only in Auto Apply's tabs. The guards are the same: the saved account only, one press until the site lets it in, no CAPTCHA, code box, error or typing.
- `followWorkday` now runs before the press. Before, a page that loaded straight after the press could stop the script before it asked to follow the tab.
- Verify is still pressed only in Auto Apply's tabs.

Left: try it on a real Workday sign-in.
