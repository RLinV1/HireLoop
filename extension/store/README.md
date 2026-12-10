# Chrome Web Store graphics

These images are for the HireLoop extension's Chrome Web Store listing.
`make-assets.mjs` draws all of them. The extension's real popup and review
panel are rendered from `extension/src`; the job form and "Northwind
Robotics" are made up.

| File | Where it goes in the Store dashboard |
| --- | --- |
| `assets/promo-small-440x280.png` | Store listing, Graphic assets, **Small promo tile** |
| `assets/promo-marquee-1400x560.png` | Store listing, Graphic assets, **Marquee promo tile** |
| `assets/screenshot-1-1280x800.png` to `screenshot-4-...` | Store listing, Graphic assets, **Screenshots** (up to 5; the Store wants 1280x800 or 640x400) |

All are 24-bit PNG with no alpha. The 128x128 store icon is
`extension/icons/icon128.png`.

The script also writes `frontend/public/og-image.jpg`, the 2400x1260 share
card the website shows when its link is posted.

## Rebuild

From the repo root:

    node extension/store/make-assets.mjs

You need Node, Playwright (`npm ci` in `extension/` installs `playwright-core`)
and a Chromium. Set `CHROME_PATH` to the Chromium binary if it is not at
`/opt/pw-browsers/chromium`. The script uses Figtree if it is installed, then
Inter, then the system font.
