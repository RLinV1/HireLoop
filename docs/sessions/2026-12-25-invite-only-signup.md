# Invite-only sign-up, and Cloudflare in front of the live site

The owner wants a live site on Google Cloud that only invited people can use,
behind Cloudflare, with every new account confirmed by email.

- `SIGNUP_ALLOWED_EMAILS` decides who may sign up, by email or provider. It
  lives in the API because Cloudflare Access can guard only the website: the
  extension and the Claude connection cannot pass its sign-in page.
- The live hosts' Compose files fix `AUTH_AUTOCONFIRM` to `"false"`. The
  generated `.env` says `true` and used to win.
- Caddy takes the visitor's address from Cloudflare's header, only from
  Cloudflare's ranges, and passes on that one address.

Left: nothing is created on Google Cloud yet. The order is in
`infra/gcp/README.md`, with "Cloudflare in front" after the first deploy. Real
SMTP is needed before anyone can sign up.
