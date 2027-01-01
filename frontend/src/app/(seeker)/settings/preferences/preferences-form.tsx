"use client";

import { useState } from "react";

import { statesNarrowCountries, type FeedFilters } from "@/app/(seeker)/jobs/filter-query";
import { savePreferences } from "@/app/onboarding/applicant/actions";
import { Field, RoleStep } from "@/app/onboarding/applicant/role-step";
import type { PickOption } from "@/components/filter-controls";
import { ExternalLinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { hiddenSourcesError, orderSources, SOURCE_OPTIONS, toggleSource } from "@/lib/job-source";

import { useUnsavedChanges } from "../unsaved-changes";

/**
 * The saved job preferences, edited in place with onboarding's own Role step
 * (`dense`), and saved the way onboarding saves them (PUT, a picked state
 * narrowing its country). Save is on only when something changed and the
 * three answers onboarding requires (role, job type, workplace) are given.
 * Unsaved edits hold a leave guard (../unsaved-changes).
 * The visa filter, which the Jobs page sets and onboarding no longer asks,
 * rides along unchanged.
 */
export function PreferencesForm({
  initial,
  initialHidden,
  roles,
  places,
  seasons,
}: {
  initial: FeedFilters;
  initialHidden: string[];
  roles: PickOption[];
  places: PickOption[];
  seasons: PickOption[];
}) {
  const toast = useToast();
  const [saved, setSaved] = useState(initial);
  const [answers, setAnswers] = useState(initial);
  const [savedHidden, setSavedHidden] = useState(() => orderSources(initialHidden));
  const [hidden, setHidden] = useState(savedHidden);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = JSON.stringify([answers, hidden]) !== JSON.stringify([saved, savedHidden]);
  const siteError = hiddenSourcesError(hidden);
  const complete =
    // A role the student typed counts as a role (2026-11-16).
    answers.roles.length + answers.customRoles.length > 0 &&
    answers.jobTypes.length > 0 &&
    answers.workStyles.length > 0;
  useUnsavedChanges(changed, { save, reset });

  function reset() {
    setAnswers(saved);
    setHidden(savedHidden);
    setError(null);
  }

  async function save(): Promise<string | null> {
    if (!complete) return "Pick a role, a job type and a workplace to save.";
    if (siteError) return siteError;
    setError(null);
    setSaving(true);
    try {
      const next = statesNarrowCountries(answers);
      const { error: saveError } = await savePreferences(next, hidden);
      if (saveError) {
        setError(saveError);
        return saveError;
      }
      setSaved(next);
      setAnswers(next);
      setSavedHidden(hidden);
      toast.show({ message: "Your job preferences are saved." });
      return null;
    } catch {
      setError("Could not reach the server.");
      return "Could not reach the server.";
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col">
      <RoleStep
        dense
        answers={answers}
        set={(change) => setAnswers((a) => ({ ...a, ...change }))}
        roles={roles}
        places={places}
        seasons={seasons}
      />

      <Field dense Icon={ExternalLinkIcon} label="Job Sources" tag={false}>
        <div role="group" aria-label="Job Sources" className="flex flex-wrap gap-2">
          {SOURCE_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              pressed={!hidden.includes(o.value)}
              onClick={() => setHidden((now) => toggleSource(now, o.value))}
            >
              {o.label}
            </Chip>
          ))}
        </div>
        <p className="text-note text-ink-meta mt-2">
          Where HireLoop finds jobs. Turn one off to hide its jobs.
        </p>
      </Field>

      {/* Pinned to the foot of what scrolls (the modal's section, or the
          page), so Save is in view however far down the student is: at the
          end of seven fields it sat below the fold (KAN-364). */}
      <div className="bg-panel border-border-subtle sticky bottom-0 z-10 flex flex-col gap-3 border-t py-4">
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
        {changed && !complete && (
          <p className="text-note text-ink-meta">
            Pick a role, a job type and a workplace to save.
          </p>
        )}
        {siteError && (
          <p role="alert" className="text-note text-danger">
            {siteError}
          </p>
        )}
        <div className="flex gap-3">
          <Button onClick={save} disabled={!changed || !complete || siteError != null || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          {changed && !saving && (
            <Button variant="secondary" onClick={reset}>
              Discard
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
