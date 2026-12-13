## Why

The owner of a HireLoop install may want to offer its AI to the people who
use that install and recover the model costs. Today the only limits are free
daily caps. This adds AI credits and Stripe Billing as an option the install's
owner turns on; it is off by default, and an install without it behaves
exactly as before.

## What Changes

- Credits: 1 credit is 1 cent of AI. Each AI action has a cost in credits
  (tailoring a resume 5, answering an application form 1, a cover letter 1,
  reading a resume 1), all settings.
- A monthly plan grants 500 credits each paid month. Unused plan credits are
  kept one more month, so a balance tops out at two months' worth.
- Credit packs (500, 1,000 and 2,000 credits) are bought once and kept 12
  months. Plan credits are spent first.
- At zero credits a user keeps using their own AI key: `spend` takes nothing
  and the caller uses the next source.
- Stripe Checkout for the plan and packs, the Stripe Customer Portal for
  cancelling and cards, and a signed, idempotent Stripe webhook that grants
  the credits.
- `BILLING_ENABLED` is false by default. Live Stripe keys are refused unless
  `STRIPE_ALLOW_LIVE` is set.

Out of scope: the Settings page UI, wiring each AI route to `spend` (the
own-key model router calls it), refunds taking credits back, and tax.

Pull request: `feat(billing): credits and Stripe Billing, off by default`.

## Impact

- `backend/app/services/credits.py`, `backend/app/services/stripe_billing.py`,
  `backend/app/routers/billing.py`, `backend/app/models/billing.py`,
  `backend/app/schemas/billing.py`, `backend/app/config.py`, one migration.
- `selfhost/NO-PHONE-HOME.md` (Stripe), `docs/billing.md`,
  `backend/CLAUDE.md`.
