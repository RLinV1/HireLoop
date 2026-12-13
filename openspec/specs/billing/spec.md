# billing Specification

## Purpose

AI credits and Stripe Billing, an option the owner of a HireLoop install turns
on to charge the people who use it for AI. Off by default. Design notes:
`docs/billing.md`.

## Requirements

### Requirement: Billing is off unless the install's owner turns it on

The system SHALL leave billing off by default. With `BILLING_ENABLED` false, no request reaches Stripe, the billing routes other than `GET /billing` answer 404, and spending credits takes nothing, so AI features use the next source.

#### Scenario: Default install

- **WHEN** `BILLING_ENABLED` is not set
- **THEN** `GET /billing` answers `enabled: false` and `POST /billing/checkout` answers 404

#### Scenario: Live key without permission

- **WHEN** billing is on and `STRIPE_SECRET_KEY` starts with `sk_live_` while `STRIPE_ALLOW_LIVE` is not set
- **THEN** checkout answers 503 and nothing is sent to Stripe

### Requirement: Credits are spent plan first and never below zero

The system SHALL spend an action's credits from plan credits before pack credits, soonest to expire first, and SHALL refuse the whole action when the user's unexpired credits are fewer than its cost.

#### Scenario: Plan before pack

- **WHEN** a user with 3 plan credits and 500 pack credits tailors a resume (5 credits)
- **THEN** the 3 plan credits and 2 pack credits are spent, leaving 498

#### Scenario: Not enough credits

- **WHEN** a user with 4 credits tailors a resume
- **THEN** nothing is spent and the caller falls back to the user's own AI key

#### Scenario: Expired credits

- **WHEN** a grant's expiry has passed
- **THEN** its credits are not counted or spent

### Requirement: Stripe events grant credits once

The system SHALL grant credits only from a Stripe event whose signature checks out with the webhook secret, and SHALL grant each event's credits at most once.

#### Scenario: Plan renewal

- **WHEN** Stripe sends a signed `invoice.paid` for the plan's subscription
- **THEN** the user gets 500 plan credits that expire one month after the paid period ends

#### Scenario: Pack bought

- **WHEN** Stripe sends a signed `checkout.session.completed` for a paid pack
- **THEN** the user gets the pack's credits, kept for 12 months

#### Scenario: Same event twice

- **WHEN** Stripe sends the same event again
- **THEN** the webhook answers 200 and no credits are added

#### Scenario: Bad signature

- **WHEN** a request to the webhook has a missing, wrong or old signature
- **THEN** the webhook answers 400 and nothing changes
