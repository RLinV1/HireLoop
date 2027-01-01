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
  press_next: {
    label: "Press Next",
    title: "This step is filled, and more steps follow. Check it, then press Next on the page.",
  },
  submit_captcha: {
    label: "CAPTCHA: Press Submit",
    title:
      "This site has a CAPTCHA, so HireLoop can't press Submit for you. Check the form and press Submit yourself.",
  },
  submit_answers: {
    label: "Read Answers, Then Submit",
    title: "HireLoop AI wrote answers on this form. Read them, then press Submit yourself.",
  },
  submit_odd: {
    label: "Check AI Answer, Then Submit",
    title:
      "An answer HireLoop AI wrote has a link, an email address, a phone number or words copied from the page. Check it, then press Submit yourself.",
  },
  submit_prefilled: {
    label: "Check Boxes, Then Submit",
    title: "This page filled in some answers by itself. Check them, then press Submit yourself.",
  },
  submit_unsure: {
    label: "Check If It Went In",
    title:
      "HireLoop pressed Submit for this job, but the site didn't clearly say it went in. Look for a confirmation on the page or in your email before you submit it again.",
  },
};

export type TabReason = keyof typeof REASONS;

export function tabReason(reason: unknown) {
  return typeof reason === "string" && Object.hasOwn(REASONS, reason)
    ? REASONS[reason as TabReason]
    : null;
}
