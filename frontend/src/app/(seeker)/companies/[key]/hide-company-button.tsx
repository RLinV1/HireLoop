"use client";

import { Button } from "@/components/ui/button";

import { useHideCompany } from "../../jobs/use-hide-company";

export function HideCompanyButton({
  companyKey,
  name,
  hidden,
}: {
  companyKey: string;
  name: string;
  hidden: boolean;
}) {
  const { hide, show, pending } = useHideCompany();
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={pending}
      onClick={() => (hidden ? show(name, companyKey) : hide(name))}
    >
      {hidden ? "Show Again" : "Hide This Company"}
    </Button>
  );
}
