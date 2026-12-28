import { ExternalLinkIcon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";

import type { Application } from "../tracker";

export function ApplicationLink({
  app,
  label = "Open",
}: {
  app: Pick<Application, "role" | "company" | "applyHref">;
  label?: string;
}) {
  if (!app.applyHref) return null;
  return (
    <a
      href={app.applyHref}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses({ variant: "ghost", size: "sm", className: "shrink-0" })}
    >
      {label}
      <ExternalLinkIcon className="size-4" />
      <span className="sr-only">
        {" "}
        ({app.role} at {app.company}, opens in a new tab)
      </span>
    </a>
  );
}
