# Tasks

## 1. API

- [x] 1.1 `services/connections.py`: posting contacts, people-search links, schools, note prompt, with unit tests
- [x] 1.2 `queries/connections.schools_of` (education entries, newest first)
- [x] 1.3 `GET /jobs/{id}/connections`, `POST /autofill/connections`, `POST /connections/note`; route tests (`tests/test_connections.py`), note listed in `tests/test_model_sizes.py`

## 2. Web app

- [x] 2.1 Possible Connections on the job's Company tab, with Draft a note and Copy
- [x] 2.2 `lib/connections.ts` link checks, with tests

## 3. Extension

- [x] 3.1 Service worker routes, page hooks and side panel wiring
- [x] 3.2 "Possible connections" section in the review, loaded when opened
- [x] 3.3 Unit tests (`test/connections.test.js`)

## 4. Docs

- [x] 4.1 `docs/connections.md`, root `CLAUDE.md` doc list, `extension/README.md`, `GLOSSARY.md`, session note

## 5. Live web search

- [x] 5.1 `SCOUT_ENDPOINTS_SEARCH` chain with no fallback, `get_search_llm`
- [x] 5.2 `POST /connections/search`, `web_search` flag, reply checks and tests
- [x] 5.3 "Search the Web for People" on the Company tab and in the side panel, with tests
- [x] 5.4 Docs: `docs/connections.md`, `scout/CLAUDE.md`, `.env.example`, Compose, NO-PHONE-HOME, extension README and PRIVACY
