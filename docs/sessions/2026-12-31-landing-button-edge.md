# 2026-12-31: a visible edge on the landing buttons

## What changed

- The landing pages' `SecondaryButton` (Add to Chrome, Log In and others) and Deny on the Claude connect page are white with `border-surface`, as the app's secondary button is. They were a grey fill with no border, which Raymond could barely see.

## Decisions

- `border-surface`, not `border-control`: the darker edge was already found too strong.
- The Google and LinkedIn sign-up buttons keep their borderless grey, which follows Google's branding rules.

## Left

- Nothing.
