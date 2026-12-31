## Why

Settings > Notifications showed the text of `?gmail_error=` from the address bar. React escapes it, so it could not run code, but a crafted link could put any sentence on a real HireLoop page.

## What Changes

- Gmail's finish route sends a short code in place of the message, and Settings shows HireLoop's own sentence for it.
- The API's specific advice stays for the errors it knows. Anything else shows "Gmail sign-in failed. Try Connect again."

## Impact

Website only: the finish route, the Gmail card and one small module. No API change.
