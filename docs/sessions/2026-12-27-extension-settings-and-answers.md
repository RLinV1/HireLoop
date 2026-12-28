# Extension settings and form answers

- **Always on now:** tracking with saved answers, and the Autofill with HireLoop AI buttons. An old off choice is ignored. Raymond's call.
- **New settings:** Tick Agreement Boxes for Me, Appearance (System, Light or Dark; Raymond dropped "same as the website", so the bridge no longer reads the website's theme), and two that show only beside a Workday page (worked here before, skills).
- **Agreements** (`agreementBox` in `extension/src/content/submit.js`): a required agreement, or one about contact for this application, is accepted. A bare "partners" no longer reads as an opt-in, since companies are named Partners.
- **Still the person's:** boxes that state a fact ("I certify my answers are true"), marketing, background checks and arbitration.
- **Worked here before** stays blank when the company is in the saved experience, and for questions about any employer or a government.
- **New York:** a town in New York State outside the city gets the New York City area marked to check; far upstate towns do not.
- **Checked:** unit tests only. Not run on a real application.
