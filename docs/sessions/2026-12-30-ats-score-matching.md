# The ATS score and Tailor read skills the same way

- Tested the score on real postings and 15 sample resumes, and fixed what it got wrong: C++ read as C, "or" lists asked for every skill, foreign phones, common headings, wrapped bullets, and versions counted as results.
- Tailor dropped every rewording of a bullet with an amount such as "50K+". It keeps them now.

**Decided:** one matcher, `skill_catalog.shows`. Add a trap there, never a second matcher.

**Left:** years of experience and degrees are still not checked. No model wrote the test wordings; they were written by hand and run through the real checks.
