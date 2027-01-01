export const GMAIL_SETUP_PROMPT = `Help me set up Google sign-in for Gmail on my own HireLoop server. You are in the HireLoop folder on my computer.

Rules:
- Never ask me for the client secret in this chat, and never print selfhost/.env or any secret in it.
- Take one browser step at a time and wait for me. I do every sign-in and accept every Google term myself.
- Read "Setup for self-hosters" in docs/gmail-notifications.md first. If it differs from this prompt, follow the document.

Steps:
1. Read only API_PUBLIC_URL from selfhost/.env. My redirect address is that value followed by /gmail/oauth/callback. Show it to me.
2. Check whether GMAIL_ENCRYPTION_KEY has a value, without showing it. If it is empty, run: sh selfhost/supabase/generate-keys.sh (in Git Bash on Windows). Never replace a key that is there.
3. Walk me through Google Cloud Console:
   - Create a project and turn on the Gmail API.
   - Set up the consent screen. If I am the only person who will use this server and Google offers the Personal type, choose it now, because it can't be changed later. It works only for the Google account that created the project, so that must be the Gmail account I will connect. Otherwise choose External and add each person's Gmail address as a test user.
   - Add the scopes gmail.send and gmail.readonly.
   - Create an OAuth client of type Web application with my redirect address.
4. Tell me to put GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in selfhost/.env myself. Then check only that both have a value.
5. Ask me first, then run: docker compose -f selfhost/docker-compose.yml up -d
6. Tell me to open Settings > Integrations in HireLoop, press Connect next to Gmail and sign in with Google, then press Allow Verification Codes. If Google says redirect_uri_mismatch, compare the two addresses character by character.
7. If I chose External, tell me that Google ends the sign-in every 7 days while the app is in Testing. Offer to show me Publish App and explain its warning screen and its limit of 100 people first.`;
