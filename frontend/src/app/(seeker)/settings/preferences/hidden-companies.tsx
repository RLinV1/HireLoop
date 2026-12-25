"use client";

import { Button } from "@/components/ui/button";
import type { HiddenCompany } from "@/lib/hidden-company-actions";

import { useHideCompany } from "../../jobs/use-hide-company";

export function HiddenCompanies({ companies }: { companies: HiddenCompany[] }) {
  const { show, pending } = useHideCompany();
  return (
    <ul className="divide-border-subtle divide-y">
      {companies.map(({ company_key: key, name }) => (
        <li key={key} className="flex items-center justify-between gap-4 py-2">
          <span className="text-body text-ink min-w-0 break-words">{name}</span>
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            aria-label={`Show ${name} again`}
            onClick={() => show(name, key)}
          >
            Show Again
          </Button>
        </li>
      ))}
    </ul>
  );
}
