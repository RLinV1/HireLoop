"use client";

import type { Dispatch, SetStateAction } from "react";

import { SuggestField } from "@/components/ui/suggest-field";
import type { AutofillAnswers } from "@/lib/autofill-answers";
import { suggestAddress, type AddressField, type AddressSuggestion } from "@/lib/place-actions";

const FIELDS: { field: AddressField; label: string }[] = [
  { field: "address_line1", label: "Street Address" },
  { field: "address_city", label: "City" },
  { field: "postal_code", label: "ZIP or Postal Code" },
  { field: "county", label: "County" },
];

export function AddressFields({
  draft,
  setDraft,
}: {
  draft: AutofillAnswers;
  setDraft: Dispatch<SetStateAction<AutofillAnswers>>;
}) {
  const search = (field: AddressField, typed: string) =>
    suggestAddress(field, {
      address_line1: null,
      address_city: draft.address_city,
      postal_code: draft.postal_code,
      county: draft.county,
      [field]: typed,
    });

  async function change(field: AddressField, value: string) {
    setDraft((d) => ({ ...d, [field]: value || null }));
    if (field !== "postal_code" || !/^\d{5}$/.test(value)) return;
    const found = (await search(field, value)).find((s) => s.name === value);
    if (found) setDraft((d) => (d.postal_code === value ? { ...d, ...found.fill } : d));
  }

  return FIELDS.map(({ field, label }) => (
    <SuggestField
      key={field}
      id={`answers-${field}`}
      label={label}
      value={draft[field] ?? ""}
      onValueChange={(value) => void change(field, value)}
      onPick={(name, item: AddressSuggestion) =>
        setDraft((d) => ({ ...d, ...item.fill, [field]: name }))
      }
      suggest={(typed) => search(field, typed)}
      wait={field === "address_line1" ? 400 : undefined}
      openOnFocus={field !== "address_line1"}
      keepTyped
    />
  ));
}
