const REASONS = {
  press_apply: {
    label: "Press Apply",
    title: "Press Apply on this page. HireLoop fills the form when it opens.",
  },
  bot_check: {
    label: "Check You're a Person",
    title:
      "This site wants to check you are a person. Finish its check and HireLoop fills the form.",
  },
  site_down: {
    label: "Site Not Answering",
    title: "This site isn't answering. Try again later.",
  },
};

export type TabReason = keyof typeof REASONS;

export function tabReason(reason: unknown) {
  return typeof reason === "string" && Object.hasOwn(REASONS, reason)
    ? REASONS[reason as TabReason]
    : null;
}
