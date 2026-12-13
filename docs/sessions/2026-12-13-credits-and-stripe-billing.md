# 2026-12-13: AI credits and Stripe Billing

## What changed

- New tables `credit_grants`, `credit_spends`, `billing_customers`,
  `stripe_events` (migration `b7d2e9c4a618`, RLS on, no policies).
- `backend/app/services/credits.py`: balance, idempotent grant, spend
  (locks the account's grants, plan first, all or nothing), refund.
- `backend/app/services/stripe_billing.py`: Stripe customer, Checkout,
  Customer Portal, webhook signature check, event handling. Plain `httpx`,
  no Stripe SDK.
- `backend/app/routers/billing.py`: `GET /billing`, `POST /billing/checkout`,
  `POST /billing/portal`, `POST /billing/stripe-webhook`.
- Settings `BILLING_ENABLED` (false), `STRIPE_*`, `CREDITS_*`, `BILLING_*`;
  `.env.example`, `selfhost/.env.example`, Compose, `NO-PHONE-HOME.md`.
- `docs/billing.md`, `backend/CLAUDE.md` ("AI credits and billing").
- OpenSpec change `add-credits-and-stripe-billing`, archived.

## Decisions and why

- Raymond (2026-12-12): "paid plan should be pay by use", "we can add
  subscription model but add credits", "and add stripe billing", "so
  subscription plan with have a limit of credits they can use to tailor",
  "otherwise they would have to supply their own ai key".
- Prices from the plan doc: 1 credit is 1 cent; a $5 plan grants 500 a
  month with one month's rollover; packs of 500, 1,000 and 2,000 kept a
  year. Stripe prices are set in Stripe, not here.
- HireLoop keeps its own credit count: Stripe's billing credits apply only
  when an invoice is made, so they can't refuse an AI call at zero.
- Off by default, and live keys refused without `STRIPE_ALLOW_LIVE`: the
  repo's rule is that a self-hosted install contacts nothing it didn't ask
  for, and this PR was built in Stripe test mode only.
- The repo root says there is no hosted HireLoop. This is written as an
  install owner's option, not a hosted service.

## What is left

- The Settings page (credits left, Buy, Manage billing).
- Calling `credits.spend` from the AI routes, through the own-key model
  router (credits, then the user's own key, then ask for one).
- Refunds and disputes taking credits back; Stripe Tax.
- The database tests ran here on a plain Postgres with only these tables
  (no pgvector); CI runs them on the full schema.

## How to pick up

Read `docs/billing.md`, then `services/credits.py`'s docstring for how a
route pays.
