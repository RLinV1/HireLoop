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

  return { norm, cleanLabel, display, words, isPlaceholder, isNoAnswer };
});
