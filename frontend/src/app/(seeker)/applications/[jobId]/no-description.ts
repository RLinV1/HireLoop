import type { Application } from "../../tracker";

export type NoDescription = { closed: true } | { closed: false; href: string | null };

export function noDescription({
  open,
  postingHref,
}: Pick<Application, "open" | "postingHref">): NoDescription {
  if (open === false) return { closed: true };
  return { closed: false, href: postingHref ?? null };
}
