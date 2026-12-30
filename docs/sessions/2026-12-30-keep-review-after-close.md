# The review survives closing the panel

- Closing the panel used to end the page's review, so opening it again showed nothing filled. The page now keeps it until the user leaves the page, signs out, or changes the server or account.
- Workday's next-step filling pauses while the panel is closed.

**Decided:** sign-out ends reviews through the service worker (`reviewReset`), since the closing port no longer does.

**Left:** loading the page again still loses the review, since the page's fields are new.
