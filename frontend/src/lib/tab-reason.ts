const REASONS = {
  press_apply: {
    label: "Press Apply",
    title:
      "Press Apply on this page when you are ready to apply. On some sites that sends it at once. HireLoop fills a form that opens here; if it doesn't, press Fill in the HireLoop side panel.",
  },
  bot_check: {
    label: "Check You're a Person",
    title:
      "This site wants to check you are a person. Finish its check; if the form doesn't fill, press Fill in the HireLoop side panel.",
  },
  press_fill: {
    label: "Press Fill",
    title: "HireLoop won't fill this page on its own. Press Fill in the HireLoop side panel.",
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
