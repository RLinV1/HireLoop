# Custom sections

A user can add a section the bank has no fixed place for: Volunteering,
Languages, Interests, Publications or a Summary. Before this, the bank and every
built resume had seven fixed sections, and import dropped the text under any
other heading the parser found.

## Decisions

| Question | Decision | Why |
|---|---|---|
| What a section holds | The user picks **Entries** or **Lines** when adding it. It never changes. | Entries fit Volunteering and Publications. Lines fit a Summary, Languages and Interests. |
| How many | **5 per owner** (an upload, or the user's own) | Keeps the section nav and the editor's Sections panel short |
| Import | Each heading the bank has no section for becomes a **Lines** section of that name, owned by the upload. **References** is skipped. | It was found and thrown away. References say nothing about the user. |
| Where it prints | **Last**, after Technical Skills. A section whose name holds Summary, Objective, Profile or About Me prints **first**. The user can drag any section in the Sections panel. | Most extra sections close a resume. A summary opens it. |
| Fit to One Page | **Cut first** | The user's own sections are the least needed, and Fit's last step leaves the header alone, so Fit must be able to cut them |
| Tailor | Reads them as any shown entry | Tailor reads the built resume view, which already holds them |
| A Summary | Offered as a suggested name in Add a Section (a Lines section) | Costs no code of its own |

## The model

- `bank_section` has a `custom` value. A custom entry is a `bank_entries` row
  with section `custom` and `custom_section_id` set. The CHECK
  `bank_entries_custom_section_check` keeps the two together.
- `bank_custom_sections` holds each section: `name`, `layout` (`entries` or
  `lines`), and `resume_id`, its owner, by the same rule as an entry's (ADR
  0004). An import's sections belong to the upload, go with it and are replaced
  by Import Again. A section the user adds belongs to the picked upload, or to
  the user (no owner) under All Experiences or a built resume. There is one name
  per owner, ignoring case (`bank_custom_sections_owner_name_key`,
  `NULLS NOT DISTINCT`). RLS is on, with no policies.
- **A custom section never takes a fixed section's printed name** (Education,
  Leadership & Activities, Technical Skills, and so on). The page would print two
  headings of that name, so the API answers 422.
- **A Lines section's lines are bullets.** The section holds one entry titled
  with the section's name, and its bullets are the lines. Bold and italic, Add
  Bullet, hiding a line, Tailor's rewording and Fit's bullet cuts all work on
  them with no code of their own. The title never prints.

## On a built resume

- **The view groups custom sections by name** (`resume_view.custom_key`,
  `custom:<name>`, case and spacing ignored). Two uploads that each hold a
  Languages section print one Languages heading. The first section's name and
  layout win.
- **Entries print as a project does**: title and organization on the left, dates
  on the right, then bullets. There is no location. **Lines print with no
  heading and no dot**, each line a `\resumeItem` in the list the skills sit in,
  and each line is a bullet box to the editor.
- **The order is `PageSettings.section_order`**, which takes custom keys after
  the seven fixed sections (each once, at most 30, 80 characters each). A custom
  section the order does not name prints by `resume_render.printed_order`
  (summary first, else last). The editor's Sections panel lists the same order
  (`model.ts`, `printedOrder`), and a drag writes the custom keys into the order.
  A rename changes the key, so a renamed section goes back to its default place.
- **A sent resume's hash is unchanged for a resume with no custom section**: a
  fixed section's empty `label` and `layout` stay out of `content_hash`.

## The screens

- **Experiences view:** a card per custom section after the fixed ones and
  Skills. Add a Section is a text button under the side menu and the last row of
  Add Experience's menu. It takes a name (with Summary, Volunteering, Languages,
  Interests and Publications offered) and the layout. An Entries section's card
  works as a fixed card's, and its list menu holds Rename Section and Delete
  Section (with its entries). A Lines section has no list: its card's pencil
  opens its lines in the form, and its menu keeps Rename and Delete. Under All
  Experiences, two sections of one name each add their owner's name.
- **Resume editor:** the Experiences picker and Cut From Resume group custom
  entries under their section's name, and the Sections panel lists them where
  they print.
- **Onboarding's parse preview** lists each Lines section the reading found.

## Reading

- The AI reading returns any section that is not one of the six as `custom`,
  with its heading as the title and its lines as bullets (never References). So
  a section the parser's rules miss is kept too. A heading that names a fixed
  section (courses, skills, work experience, by `section_of`) is never one. A
  parser section of the same heading is the model's (`bank_import._same_heading`)
  and adds nothing. An upload keeps the first five.

## Still open

- Scout's facts (`workit_scout.facts`) and the extension read the six fixed
  sections only, so a custom section's text never reaches them.
- An entry's layout cannot change. A user who picked the wrong one deletes the
  section and adds it again.
- Intake (Fill With Scout) asks about the fixed sections only.
