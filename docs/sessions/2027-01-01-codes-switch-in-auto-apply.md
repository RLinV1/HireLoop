# The verification codes switch is in Settings > Auto Apply (2027-01-01)

- Raymond asked for both: the switch belongs with Auto Apply, not Notifications, and the extension's envelope should open it.
- The switch still covers accounts made after the person presses Fill, not only Auto Apply's, so its line says so and Auto Apply being off does not lock it.
- The envelope opens the setting only while the switch is off. With it on, it has to look for the code.
- Notifications keeps one sentence with a link: extensions up to 0.19.0 open that page.
- `GmailSwitch`, `use-gmail-status.ts` and `gmail-codes-step.ts` stay in `settings/notifications/`, because the other Gmail switches and Integrations use them too.
- Android, iPhone and desktop need nothing: no app names where the switch is, and the desktop app shows the website.
