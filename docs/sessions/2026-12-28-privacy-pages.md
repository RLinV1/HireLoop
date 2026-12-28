# The privacy pages match what HireLoop does

- Raymond is submitting the extension to the Chrome Web Store, whose reviewer reads the policy.
- `extension/PRIVACY.md` named a tracking switch that #494 removed, and did not say that an open panel sends a job page's address and title to the server without a press. Both are corrected.
- The website's Privacy Policy said the authors never receive data and that AI is Ollama by default. On the live site the authors are the operator and there is no local AI. It now covers the live site, API keys, ChatGPT and what the extension saves, with the Store's Limited Use statement.
- `extension/test/privacy-policy.test.js` fails when the policy names, in bold, a button or setting the extension no longer has.
- `store/LISTING.md`: tick Health information and Web history on the data form.

**Left:** Raymond makes the reviewer's test account and submits the listing.
