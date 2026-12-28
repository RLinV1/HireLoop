# The two AI buttons on the live site

- **Problem:** Tailor My Resume and Write Cover Letter used the local model on the live site, which has none. No keyword was cached there either, so Tailor stopped at its keyword step.
- **Fix:** `services/ai_writer.py` answers `claude` on the live site for tailoring, letters, Settings and interview prep. `keywords.ensure` falls back to the ATS score's skill reader there.
- **Wording:** Claude or ChatGPT, what to say to it, and where to connect it.
- **Left:** the user's own API key does not write tailoring or letters. A real ChatGPT sign-in has still not been run.
