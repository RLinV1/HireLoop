# Update notices for Chrome Web Store installs (2027-01-01)

- Raymond: the notice should also show for people who install from the store. It was off there, because Chrome updates those copies itself.
- Chrome holds an update back while the extension is in use and fires `onUpdateAvailable`. The worker keeps that version in session storage and the panel offers Update Now.
- Chrome usually updates quietly, so most store users would never see that line. The panel therefore also says once "HireLoop was updated to ..." after the version changed, on both kinds of install.
- `requestUpdateCheck` was not used: it would be a request of the extension's own.
- Left: the store path can't be tried until a version after this one is in the store.
