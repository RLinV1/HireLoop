## MODIFIED Requirements

### Requirement: A star hidden from screen readers still marks a field required

The extension SHALL treat a field as required when any of its labels holds a required star (`*` or `✱`) or an `abbr` titled "required", including a star marked `aria-hidden`. A radio or checkbox question SHALL be required when the words of its question hold such a star, when a star stands on its own between the question and its choices, or when an element that holds only that question is marked `aria-required`.

#### Scenario: Workday's required listbox with a hidden star

- **WHEN** a listbox's label reads "How Did You Hear About Us?" followed by `<abbr title="required" aria-hidden="true">*</abbr>` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank

#### Scenario: A required Yes/No question with a hidden star

- **WHEN** a question with Yes and No radio buttons is followed by a star marked `aria-hidden` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank

#### Scenario: Another question's star

- **WHEN** a question with choices has no star and the question above it has one
- **THEN** the question with choices stays optional
