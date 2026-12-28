# The extension signs in one way

- Bug: the website said "Connected" and the panel stayed on Sign In. It watched the saved email, which did not change, and only when framed over a page. It now watches the session's access token too, in Chrome's side panel as well.
- The live server: Connect opens the website at once, and the sign-in screen has one button. Any other server: email and password only.

**Decided (Raymond):** no Google in the panel for self-hosted servers, and never send their users to the live site.

**Left:** a self-hosted account made with Google has no password, so it must set one before it can use the extension.
