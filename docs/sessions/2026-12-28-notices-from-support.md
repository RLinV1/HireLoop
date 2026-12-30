# Notification emails from the support address

- **Done:** the live site sends notification emails from `support@` its domain, through the mail server it already uses for sign-up. Verification codes ask Google only to read.
- **Decided by Raymond:** notifications should come from HireLoop, not from a person's own Gmail to themselves.
- **Off by default,** with a cap of 20 a day for each person. Sign-up mail uses the same service, so notifications must not use up its allowance.
- **Self-hosted servers** keep the person's own Gmail, unless the operator sets `NOTICE_FROM_EMAIL`.
- **Old connections:** a Gmail connected on the live site before this still holds the permission to send. HireLoop no longer uses it. Disconnect and connect again to drop it.
- **Migration:** `a41f7c9e2d58`.
- **Left:** make sure `support@` reaches an inbox, and send a real notification from the live site.
