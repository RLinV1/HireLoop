# 2026-12-27: Restart screen padding

Raymond's screenshot showed the side panel's Restart HireLoop screen with its words and button against the panel's edges. `#restart` was missing from the padding rule in `popup.css`. It is in it now, and `extension/test/popup-layout.test.js` checks every screen.

**Rule:** a new screen in `popup.html` goes in that rule and that test.
