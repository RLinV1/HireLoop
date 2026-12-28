## Why

The Chrome Web Store pictures showed the old logo and overlay panel, and one said the extension never presses Submit. Submit for me makes that untrue, and the Store can reject a listing that misdescribes the extension.

## What Changes

- `extension/store/make-assets.mjs` loads the real extension, fills a made-up form from a stand-in server on the same computer and pictures the side panel.
- The four screenshots and two promo pictures are drawn again.
- The listing notes name the website as the homepage and say the promo video must be a YouTube link.

## Impact

Store pictures, their script and their docs only. The extension package does not change.
