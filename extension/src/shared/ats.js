// The ATS score in the side panel (docs/ats_score.md): what to send for the page
// the user has open, and how to show the answer. Pure, so tests read it.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.jfhAts = api;
})(globalThis, function () {
  "use strict";

  // The API cuts a posting past this; sending more is wasted.
  const MAX_DESCRIPTION = 30000;
  const RANK = { high: 0, medium: 1, low: 2 };

  /**
   * The request body for a page: its job title (`title`, from job.js's
   * guessJob) and its visible text as the description.
   */
  function pageRequest({ title, text }) {
    return {
      title: String(title || "").trim().slice(0, 300) || "This job",
      description: String(text || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_DESCRIPTION),
    };
  }

  function band(score) {
    if (score >= 80) return "Strong match";
    if (score >= 60) return "Fair match";
    return "Weak match";
  }

  /** What the side panel shows: the score, its band, missing keywords (required
   *  first) and the top `tips` suggestions, most urgent first. */
  function summary(result, tips = 3) {
    const missing = result.keywords.filter((k) => !k.found);
    missing.sort((a, b) => (a.kind === "required" ? 0 : 1) - (b.kind === "required" ? 0 : 1));
    const ordered = [...result.suggestions].sort((a, b) => RANK[a.priority] - RANK[b.priority]);
    return {
      score: result.score,
      band: band(result.score),
      resume: result.resume_name,
      found: result.keywords.length - missing.length,
      total: result.keywords.length,
      missing: missing.map((k) => k.keyword),
      tips: ordered.slice(0, tips).map((s) => s.text),
    };
  }

  return { pageRequest, summary, band, MAX_DESCRIPTION };
});
