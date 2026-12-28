# IBM's application takes the resume

- IBM's careers site is Avature. Its From Device upload sits in a closed step: the resume went in, but nothing showed until the button was clicked. Fill now opens the step (`openStep` in `extension/src/content/fill.js`) with the file window held back, and leaves Continue to the applicant.
- The panel called the job "IBM", from a visually hidden heading. It now skips a heading that is only the company's name.
- Checked with IBM's own public upload script in a browser: closed after attaching before the fix, open with the file's name and Continue after it.

**Left:** not run on a signed-in IBM application, which needs an account. The steps after Continue are not checked.
