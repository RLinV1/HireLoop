# Hold requests while a deploy restarts the app

## Why
On 2026-12-27 every page of the live site answered 502 for a minute or two during a deploy. `docker compose up` stops all changed containers first and then starts them in order, so the website and the API were down together, and the front server (`edge`) passed the failure on at once.

## What Changes
- `edge` retries the website and the API for up to 75 seconds before it answers 502.
- A deploy replaces the API and waits for it, then replaces the rest. The two are never down together.
- `edge` is recreated when its Caddyfile changes. It kept the old file before, since Git replaces the file that the container has mounted.

## Impact
- Code: `infra/aws/host/`, `infra/gcp/host/`
- A page opened during a deploy loads slowly. A page that needs the API while the API restarts can still show its own "can't reach" message.
