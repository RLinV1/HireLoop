# Signature logo everywhere (2026-12-27)

**Asked:** Raymond picked the "Original signature" logo on 2026-12-26 and asked for
it in the README and the apps.

**Changed:** the handwritten h replaces the Orbit ring on the website, the README,
the favicon, the share card, the extension and every app. iOS had a plain H and
Android an arrow, both from before Orbit. The word "hireloop" is the same.

**Decided:**

- `npm run favicon` now writes the desktop, tray and iOS images too. They were made
  by hand before, which is how iOS missed the last logo.
- The h keeps its normal stroke at 16 px, where it still reads as an h.
- On the share card (`og-image.jpg`) only the logo was replaced.

**Left:** the Chrome Web Store images in `extension/store/assets/` and the demo
video still show older logos. `node extension/store/make-assets.mjs` redraws the
store images with the new one; they then need uploading to the store by hand.
