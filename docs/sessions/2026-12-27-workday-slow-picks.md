# Workday: late picks, skill names, Autofill with Resume

Raymond's screenshots from Cerity Partners' Workday.

- **School and major were filled but red.** Workday showed the pick after more than 0.8 seconds. The code took that for a miss and searched again, and each new search counted the late pick as already there, so nothing ever counted. It now waits up to 4 seconds and never searches a box that holds an answer.
- **Missed skills.** "Apache Cassandra" now matches "Cassandra", "Amazon Web Services (AWS)" matches "AWS", "React.js" matches "React".
- **Autofill with Resume** gets the resume. The upload box itself never says "resume"; the step's name does.

**Not checked:** a real Workday application. The mock flow (`extension/test/fixtures/workday-apply.html`) shows picks late on purpose (`W.search.pick`).
