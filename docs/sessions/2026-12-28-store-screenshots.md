# New Chrome Web Store pictures

- Raymond was filling in the store listing and needed screenshots. The old ones showed the old logo and overlay panel, and one said HireLoop never presses Submit, which Submit for me made untrue.
- `extension/store/make-assets.mjs` now loads the real extension, fills a made-up form from a stand-in server and pictures the side panel beside it. All four screenshots and both promo pictures are new.
- `LISTING.md`: the homepage is gethireloop.me, and the promo video takes only a YouTube link.

**Decided:** the website's share card (`og-image.jpg`) is unchanged. The script draws it too, so restore it with git when only the store pictures should change.

**Left:** Raymond uploads the 0.18.0 package and pictures and submits the listing for review.
