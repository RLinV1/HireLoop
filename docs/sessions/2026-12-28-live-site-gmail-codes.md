# Gmail codes on the live site

- **Done:** the live site offers **Fill Verification Codes From Gmail** to everyone, off until they turn it on. `gmail_codes.setting` asks only for a Google client now, not for a self-hosted server.
- **Decided by Raymond:** open it to everyone now, before Google verifies the app. Each person sees the "unverified app" warning, and at most 100 people can ever connect. That count never resets.
- **Kept off:** Suggest Stage Changes From Gmail. It reads the inbox every 15 minutes, and nobody asked for it there.
- **Needs:** `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` in the live server's settings, from a Web application client with the redirect `<API_PUBLIC_URL>/gmail/oauth/callback`. Until then nothing changes there. With them, **Connect** in the Gmail card also uses Google, and it asks for `gmail.send`.
- **Left:** try a real code. Then apply for Google's verification: a reason for each permission, a demo video, and likely a yearly security check. Google may refuse.
- **In the phone and desktop apps,** Google opens in the normal browser. Someone not signed in to HireLoop there is sent to sign in and must start again, so turn the switch on from a browser. This is older than this change and belongs in the website's sign-in flow.
- **To turn it off:** remove the two settings and deploy.
- **Later the same day:** Google's form says not to give live users permissions it has not approved. Raymond keeps it open to everyone, up to Google's 100 people. Settings now says so on the live site, and issue #520 records it as a known issue.
