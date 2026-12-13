## 1. Data

- [x] 1.1 Migration: `credit_grants`, `credit_spends`, `billing_customers`, `stripe_events`, each with RLS on and no policies
- [x] 1.2 Models in `app/models/billing.py`

## 2. Credits

- [x] 2.1 Settings: `BILLING_ENABLED` (false), Stripe keys and prices, credit costs, monthly credits, rollover and pack lifetimes
- [x] 2.2 `services/credits.py`: balance, idempotent grant, spend that locks the account's grants and never goes below zero

## 3. Stripe

- [x] 3.1 `services/stripe_billing.py`: customer, Checkout, Customer Portal, webhook signature check, event handling
- [x] 3.2 Live keys refused unless `STRIPE_ALLOW_LIVE`
- [x] 3.3 `routers/billing.py`: `GET /billing`, `POST /billing/checkout`, `POST /billing/portal`, `POST /billing/stripe-webhook`

## 4. Tests and docs

- [x] 4.1 Tests: signature check, spend order and refusal, grants once per event, routes off by default
- [x] 4.2 `selfhost/NO-PHONE-HOME.md`, `docs/billing.md`, `backend/CLAUDE.md`, session note
