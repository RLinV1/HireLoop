# AI credits and Stripe Billing

An option for the owner of a HireLoop install who lets other people use it
and wants them to pay for the AI they use. **It is off by default.** With
`BILLING_ENABLED` unset, nothing reaches Stripe, the billing routes answer
404, and every AI feature runs exactly as before.

## How it works

- **Credits.** 1 credit is 1 cent of AI. Each AI action costs credits, set
  in `backend/app/config.py`:

  | Action                   | Credits | Setting               |
  | ------------------------ | ------- | --------------------- |
  | Tailor a resume          | 5       | `CREDITS_TAILOR`      |
  | Answer an application form | 1     | `CREDITS_FORM_ANSWER` |
  | Write a cover letter     | 1       | `CREDITS_COVER_LETTER` |
  | Read a resume            | 1       | `CREDITS_RESUME_READ` |

- **The plan.** A monthly Stripe subscription. Each paid month grants
  `BILLING_MONTHLY_CREDITS` (500) plan credits, kept until one month after
  the paid period ends (`BILLING_ROLLOVER_DAYS`, 31). So unused credits roll
  over once and a balance tops out at two months' worth.
- **Packs.** 500, 1,000 or 2,000 credits bought once, kept a year
  (`BILLING_PACK_DAYS`, 365).
- **Spending.** Plan credits go first, then pack credits; within each, the
  grant that expires first. An action that costs more than the user has
  takes nothing, and the feature uses the user's own AI key instead
  (`backend/app/services/credits.py` shows how a route pays and refunds).
- **Where the money is.** Stripe keeps cards, invoices and receipts.
  HireLoop keeps only the Stripe customer id, the plan's state and the
  credits. Stripe's own "billing credits" apply at invoice time, so they
  can't stop an AI call when a user runs out; HireLoop keeps its own count.
- **Credits come only from Stripe's webhook**, with a checked signature, and
  each event grants once. The page Checkout returns to grants nothing.

## Setting it up (test mode first)

1. In the Stripe Dashboard, in test mode, make a product with a monthly
   price for the plan and one-time prices for the packs you offer.
2. Add a webhook endpoint at `<API_PUBLIC_URL>/billing/stripe-webhook` for
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `invoice.paid`, `customer.subscription.created`,
   `customer.subscription.updated` and `customer.subscription.deleted`.
   Stripe must be able to reach that address.
3. Turn on the Customer Portal (Settings > Billing > Customer portal) so
   users can cancel and change cards.
4. Set `BILLING_ENABLED=true`, `STRIPE_SECRET_KEY` (an `sk_test_` key),
   `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PLAN` and the `STRIPE_PRICE_PACK_*`
   you made, in `selfhost/.env`, then restart the stack. A pack with no price
   is not offered.
5. A live key (`sk_live_`) is refused until `STRIPE_ALLOW_LIVE=true`.
   Before that, read "Before charging anyone" below.

## API

`GET /billing`, `POST /billing/checkout`, `POST /billing/portal` and
`POST /billing/stripe-webhook`; `backend/app/routers/billing.py`'s docstring
has the shapes.

## Before charging anyone

- Terms, a refund policy and a privacy notice for the people you charge.
- Sales tax or VAT: Stripe Tax, or your own advice.
- A real refund in Stripe does not take credits back yet.

## Not built yet

- The Settings page: credits left, Buy, Manage billing.
- Each AI route paying with `credits.spend`: the own-key model router calls
  it, then falls back to the user's own key.
- Refunds and disputes taking credits back.
