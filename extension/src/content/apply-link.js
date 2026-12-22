(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { applyLink: api });
})(globalThis, function () {
  "use strict";

  const APPLY = /^(apply( now| online| today)?( (for|to) (this|the) (job|position|role|opening|opportunity)( online)?)?|apply for (job|position|this)|i['’]m interested|start (your |my )?application)$/i;
  const CONTROLS = "a, button, input[type='button'], input[type='submit'], [role='button']";
  const FILTERS = /filters|filter[_-]?(panel|bar|form|menu|group|container|section|drawer|modal|option)|facet|refine/i;
  const APPLICATION = /\b(first|last|full|legal|given|family|sur)[\s_-]*name\b|^\s*name\b|r[eé]sum[eé]|\bcv\b/i;
  const CHECK_TITLE = /^\s*just a moment|attention required|are you (a )?(human|robot)|verify (that )?you are|security check|human verification/i;
  const CHECK_TEXT = /(verify|verifying|confirm|checking)( that)? (you are|you['’]re|you) (a )?(human|not a (ro)?bot)|checking (your browser|if the site connection is secure)|press (&|and) hold|complete the (captcha|security check)/i;
  const CHECK_FRAME = "iframe[src*='challenges.cloudflare.com'], iframe[src*='captcha-delivery.com'], #challenge-form";

  function isForm(fields) {
    return fields.some((d) => d.kind === "file" || d.kind === "password" ||
      [d.label, d.aria, d.placeholder, d.name, d.autocomplete].some((s) => APPLICATION.test(s || "")));
  }

  function labelOf(el) {
    const shown = el.innerText || el.textContent || el.value || "";
    const label = shown.trim() ? shown : el.getAttribute("aria-label") || el.getAttribute("title") || "";
    return label.replace(/\s+/g, " ").replace(/^[\s»›→>]+|[\s»›→>!.]+$/g, "");
  }

  function inFilter(el) {
    for (let n = el.parentElement; n && n !== el.ownerDocument.body; n = n.parentElement) {
      if (n.getAttribute("role") === "search" || FILTERS.test(`${n.getAttribute("class") || ""} ${n.id}`)) return true;
      if (el.tagName !== "A" && n.tagName === "FORM" && n.querySelector("select, input[type='checkbox'], input[type='radio'], input[type='search']")) return true;
    }
    return false;
  }

  function destination(el) {
    const href = (el.getAttribute("href") || "").trim();
    if (el.tagName !== "A" || !href || href.startsWith("#")) return null;
    let url;
    try {
      url = new URL(href, el.ownerDocument.baseURI);
    } catch {
      return null;
    }
    if (url.protocol !== "https:") return null;
    url.hash = "";
    const here = new URL(el.ownerDocument.location.href);
    here.hash = "";
    return url.href === here.href ? null : url.href;
  }

  function look(doc, fields, visible) {
    if (isForm(fields)) return null;
    const controls = Array.from(doc.querySelectorAll(CONTROLS)).filter((el) => {
      if (!APPLY.test(labelOf(el)) || !visible(el) || inFilter(el)) return false;
      return !/^(mailto|tel):/i.test(el.getAttribute("href") || "");
    });
    const links = [...new Set(controls.map(destination).filter(Boolean))];
    const text = doc.body ? doc.body.innerText || doc.body.textContent || "" : "";
    const botCheck = CHECK_TITLE.test(doc.title) ||
      (!controls.length && (CHECK_TEXT.test(text.slice(0, 3000)) || Boolean(doc.querySelector(CHECK_FRAME))));
    return { link: !botCheck && links.length === 1 ? links[0] : null, press: controls.length > 0, botCheck };
  }

  function watch(doc, appeared, then, { delay = 800, busy = () => false } = {}) {
    const view = doc.defaultView;
    let timer = null;
    const observer = new view.MutationObserver(() => later());
    const stop = () => {
      observer.disconnect();
      view.clearTimeout(timer);
    };
    function later() {
      timer ??= view.setTimeout(check, delay);
    }
    function check() {
      timer = null;
      if (!appeared()) return;
      if (busy()) return later();
      stop();
      then();
    }
    observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "aria-hidden"] });
    later();
    return stop;
  }

  return { look, isForm, watch };
});
