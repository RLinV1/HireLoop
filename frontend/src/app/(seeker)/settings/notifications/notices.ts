export const NOTICES = [
  {
    key: "notify_submitted",
    title: "Application Submitted",
    line: "Email me when an application is submitted.",
  },
  {
    key: "notify_needs_input",
    title: "Needs Your Input",
    line: "Email me when an application is waiting for me.",
  },
  {
    key: "notify_errors",
    title: "Errors",
    line: "Email me when an application fails.",
  },
] as const;

export type NoticeKey = (typeof NOTICES)[number]["key"];
