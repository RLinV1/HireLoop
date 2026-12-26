# Coverage floors

Raymond asked for 80% test coverage on all the code. Every part but the website
was already there once measured correctly, so this adds the measuring and an 80%
floor, not new tests. Numbers and how to run them: `docs/ci.md`, "Test coverage".

- The floors sit in the existing jobs, so the required checks keep their names.
- First numbers were wrong: files run with `eval` counted as never run, and
  Scout measured its source while the tests ran the installed copy.

Left: the website, which gets a browser tour in its own pull request.
