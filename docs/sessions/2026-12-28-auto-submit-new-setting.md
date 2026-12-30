# Auto submit after turning the setting on

- **Asked:** "I turned on auto submit and pressed Auto Apply again and it didn't auto submit."
- **Found:** both Submit settings were on. The live Meow (Ashby) and Impiricus (Greenhouse) forms carry a reCAPTCHA badge, and HireLoop never submits those. Which job was pressed is not known: the queue was empty by then. The code also kept open tabs on the setting they were filled with, and could read a settings copy up to two minutes old.
- **Done:** the settings are read fresh for each form. Auto Apply fills open tabs again when they changed, or when the open job is picked in Up Next. A Ready tab now says why it wasn't submitted.
- **Also fixed:** a second fill of a page forgot which answers HireLoop AI wrote, so a draft with a `[blank]` could have passed as finished.
- **Decided:** the CAPTCHA stop stays, invisible reCAPTCHA included. It is there to block automated submits.
- **Left:** not run on a real job site, since that could send an application.
- **Pick up:** `extension/src/queue.js` (`fillAgain`), `extension/src/content/main.js` (`whyWaits`).
