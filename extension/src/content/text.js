// Text helpers shared by the content-side modules. Each content file is a
// classic script (so chrome.scripting can inject it) that also loads under
// Node's require for the unit tests.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { text: api });
})(globalThis, function () {
  "use strict";

  /** Lowercase, split camelCase and separators, drop punctuation, fold spaces. */
  function norm(value) {
    if (value == null) return "";
    return String(value)
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_\-\[\]().,:;/\\|]+/g, " ")
      .replace(/[^\p{L}\p{N}?'+& ]+/gu, " ")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  /** A label with folded spaces. A required marker ("*" or "✱") is kept: it says the field is required. */
  function cleanLabel(value) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim();
  }

  /** A label as the review panel shows it: no required markers. */
  function display(value) {
    return cleanLabel(value)
      .replace(/\(\s*(required|optional)\s*\)/gi, "")
      .replace(/\s*[*✱]+\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function brief(value, max) {
    const all = display(value);
    if (all.length <= max) return all;
    const asked = all.split(/(?<=[a-z)]{3}[.!?:])\s+/).find((s) => s.endsWith("?") && s.length >= 20) || all;
    if (asked.length <= max) return asked;
    const cut = asked.slice(0, max + 1).replace(/\s+\S*$/, "").slice(0, max);
    return `${cut.replace(/[\s,;:]+$/, "")}…`;
  }

  /** Words for comparing option labels: lowercase, punctuation as spaces. */
  function words(value) {
    return norm(value).replace(/[?'+&]/g, " ").replace(/\s+/g, " ").trim();
  }

  function isPlaceholder(label) {
    const w = words(label);
    if (!w) return true;
    return /^(please )?(select|choose|pick)( one| an option| an answer| a value| your [a-z ]+)?$/.test(w);
  }

  function isNoAnswer(label) {
    return words(label) === "no answer";
  }

  return { norm, cleanLabel, display, brief, words, isPlaceholder, isNoAnswer };
});
