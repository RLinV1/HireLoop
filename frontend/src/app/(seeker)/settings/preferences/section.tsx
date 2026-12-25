import { getRoleOptions } from "@/app/onboarding/applicant/role-options";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { getHiddenCompanies } from "@/lib/hidden-company-actions";

import { filtersFromPreferences } from "../../jobs/filter-query";
import { getSavedPreferences } from "../../jobs/listings";
import { HiddenCompanies } from "./hidden-companies";
import { PreferencesForm } from "./preferences-form";

/**
 * The job preferences onboarding saved, edited here with onboarding's own
 * fields (KAN-326, ./preferences-form). No other screen edits them: the
 * Jobs page reads them for a bare /jobs, then keeps its filters in the URL.
 * A failed read shows `LoadFailed` with Try Again (KAN-819), never an empty
 * form whose Save would replace what is saved.
 */
export async function PreferencesSection() {
  const [saved, options, hidden] = await Promise.all([
    getSavedPreferences(),
    getRoleOptions(),
    getHiddenCompanies(),
  ]);

  return (
    <Card as="section" aria-labelledby="job-preferences" className="flex flex-col gap-4">
      <SectionHeading as="h3" id="job-preferences">
        Job Preferences
      </SectionHeading>
      <p className="text-body text-ink-meta">
        What you&apos;re looking for. The Jobs page starts filtered by these each time you open it.
      </p>
      {saved ? (
        <PreferencesForm
          initial={filtersFromPreferences(saved)}
          initialHidden={saved.hidden_job_sites ?? []}
          {...options}
        />
      ) : (
        <LoadFailed compact title="Your Job Preferences Aren't Loading Right Now">
          We couldn&apos;t reach your saved preferences. Try again in a few minutes.
        </LoadFailed>
      )}
      <div className="border-border-subtle flex flex-col gap-2 border-t pt-4">
        <SectionHeading as="h4">Hidden Companies</SectionHeading>
        {hidden == null ? (
          <p className="text-body text-ink-meta">
            We couldn&apos;t load the companies you hid. Try again in a few minutes.
          </p>
        ) : hidden.length ? (
          <HiddenCompanies companies={hidden} />
        ) : (
          <p className="text-body text-ink-meta">
            None. Hide This Company in a job&apos;s menu takes all of its jobs off your lists.
          </p>
        )}
      </div>
    </Card>
  );
}
