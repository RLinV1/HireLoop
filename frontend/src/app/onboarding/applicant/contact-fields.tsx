"use client";

import {
  GitHubGlyph,
  LinkedInGlyph,
  OtherLinkGlyph,
  WebsiteGlyph,
} from "@/app/(seeker)/profile/icons";
import { PinIcon } from "@/components/icons";
import { SuggestField } from "@/components/ui/suggest-field";
import { TextField } from "@/components/ui/text-field";
import { suggestPlaces } from "@/lib/place-actions";
import type { ApplicantProfile } from "@/lib/profile-actions";

import { Field, fieldId } from "./role-step";

/**
 * The Profile step's location and links (KAN-372): facts most application
 * forms ask and a resume often leaves out. They save to the profile (PATCH
 * /applicants/{id}/profile), where My Profile edits them too, and the
 * autofiller reads them from there. Location is where the student lives,
 * as forms ask it ("New York, NY"); the places they want to work are
 * step 1's Location filter. Other Link stays on My Profile: forms ask for
 * these three by name.
 */
export type Contact = Pick<
  ApplicantProfile,
  "location" | "linkedin_url" | "github_url" | "portfolio_url"
>;

export const NO_CONTACT: Contact = {
  location: null,
  linkedin_url: null,
  github_url: null,
  portfolio_url: null,
};

export const LINKS = [
  {
    key: "linkedin_url",
    label: "LinkedIn",
    Icon: LinkedInGlyph,
    placeholder: "linkedin.com/in/your-name",
  },
  { key: "github_url", label: "GitHub", Icon: GitHubGlyph, placeholder: "github.com/your-name" },
  {
    key: "portfolio_url",
    label: "Portfolio or Website",
    Icon: WebsiteGlyph,
    placeholder: "your-name.com",
  },
] as const;

export function LocationField({
  value,
  onChange,
  labelledBy,
}: {
  value: string | null;
  onChange: (next: string) => void;
  /** The page's own question, which names the box: its page asks only this
   *  (2026-11-17), so it draws no heading of its own. */
  labelledBy?: string;
}) {
  const id = fieldId("Location");
  const box = (
    <SuggestField
      id="onboarding-location"
      size="lg"
      label="Location"
      labelledBy={labelledBy ?? id}
      placeholder="New York, NY"
      maxLength={100}
      value={value ?? ""}
      onValueChange={onChange}
      suggest={suggestPlaces}
      keepTyped
    />
  );
  if (labelledBy) return box;
  return (
    <Field Icon={PinIcon} label="Location" hint="Where you live, as forms ask it: city and state.">
      {box}
    </Field>
  );
}

export function LinkFields({
  contact,
  onChange,
  invalid,
  bare = false,
}: {
  contact: Contact;
  onChange: (change: Partial<Contact>) => void;
  /** The links that are not web addresses, from the last Finish. */
  invalid: ReadonlySet<keyof Contact>;
  /** Without the Links heading: its page asks only this (2026-11-17). */
  bare?: boolean;
}) {
  const fields = (
    <div className="flex flex-col gap-4">
      {LINKS.map(({ key, label, Icon, placeholder }) => {
        const id = `onboarding-${key}`;
        const bad = invalid.has(key);
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <TextField
              id={id}
              label={label}
              labelIcon={Icon}
              size="lg"
              type="text"
              inputMode="url"
              placeholder={placeholder}
              maxLength={500}
              value={contact[key] ?? ""}
              onChange={(event) => onChange({ [key]: event.target.value })}
              aria-invalid={bad || undefined}
              aria-describedby={bad ? `${id}-error` : undefined}
            />
            {bad && (
              <p id={`${id}-error`} role="alert" className="text-body text-danger">
                Enter a web address, such as {placeholder}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
  if (bare) return fields;
  return (
    <Field Icon={OtherLinkGlyph} label="Links" hint="Forms ask for these by name.">
      {fields}
    </Field>
  );
}
