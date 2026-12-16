## Why

The connector's `/register` is open (OAuth dynamic client registration) and capped at 200 clients so it can't grow without end. But nothing ever removed a client. Every time Claude or ChatGPT is set up it registers a new client, and anyone can call `/register` with Claude's callback, so 200 registrations, finished or not, filled the list for good. After that, `/register` refused every new client and no student could connect Claude or ChatGPT to HireLoop again until someone cleared the table by hand.

## What Changes

- `connector/oauth.py`: when the list is at the cap, `register_client` first drops the clients that signed no one in: registered more than ten minutes ago (a sign-in's lifetime), holding no live token and no open sign-in. Only if the list is still full does it refuse.

## Impact

- Backend only; no schema change. A client a student connected keeps working; its tokens are untouched.
- A burst of 200 registrations can still block new connections for about ten minutes, until those clients age out. A per-address brake on `/register` would close that too; not added here.
- Tests: `test_a_full_client_list_drops_clients_that_never_signed_anyone_in` in `backend/tests/test_connector.py` (fails without the change).
