(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { applyLink: api });
})(globalThis, function () {
  "use strict";

  const PLAIN = /^(apply( now| online| today)?( (for|to) (this|the) (job|position|role|opening|opportunity)( online)?)?|apply for (job|position|this))$/i;
  const MAY_SEND = /^(i['’]m interested|start (your |my )?application|(easy|quick|1[- ]?click|one[- ]click) apply)$/i;
  const SITE_PARTS = "nav, header, footer, [role='navigation'], [role='banner'], [role='contentinfo']";
  const CONTROLS = "a, button, input[type='button'], input[type='submit'], [role='button']";
  const FILTERS = /filters|filter[_-]?(panel|bar|form|menu|group|container|section|drawer|modal|option)|facet|refine/i;
  const APPLICATION = /\b(first|last|full|legal|given|family|sur)[\s_-]*name\b|^\s*name\b|r[eé]sum[eé]|\bcv\b/i;
  const CHECK_TITLE = /^\s*just a moment|attention required|are you (a )?(human|robot)|verify (that )?you are|security check\b|human verification/i;
  const CHECK_TEXT = /(verify|verifying|confirm|checking)( that)? (you are|you['’]re|you) (a )?(human|not a (ro)?bot)|checking (your browser|if the site connection is secure)|press (&|and) hold|complete the (captcha|security check)/i;
  const CHECK_FRAME = "iframe[src*='challenges.cloudflare.com'], iframe[src*='captcha-delivery.com'], #challenge-form";

  function isForm(fields) {
    return fields.some((d) => d.kind === "file" || d.kind === "password" ||
      [d.label, d.aria, d.placeholder, d.name, d.autocomplete].some((s) => APPLICATION.test(s || "")));
  }

  function clean(label) {
    return label.replace(/\s+/g, " ").replace(/^[\s»›→>]+|[\s»›→>!.]+$/g, "");
  }

  function textOf(el) {
    return clean(el.innerText || el.textContent || el.value || "");
  }

  function labelOf(el) {
    return textOf(el) || clean(el.getAttribute("aria-label") || el.getAttribute("title") || "");
  }

  function inTypedForm(el, visible) {
    const form = el.closest("form");
    return Boolean(form) && Array.from(form.querySelectorAll("input, textarea")).some((box) =>
      (box.tagName === "TEXTAREA" || ["text", "email", "tel", "url"].includes(box.type)) && visible(box));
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
    if (url.protocol !== "https:" || el.hasAttribute("download") || /\.(pdf|docx?)$/i.test(url.pathname)) return null;
    url.hash = "";
    const here = new URL(el.ownerDocument.location.href);
    here.hash = "";
    return url.href === here.href ? null : url.href;
  }

  function look(doc, fields, visible) {
    if (isForm(fields)) return null;
    const controls = Array.from(doc.querySelectorAll(CONTROLS)).filter((el) => {
      const label = labelOf(el);
      if (!(PLAIN.test(label) || MAY_SEND.test(label)) || !visible(el) || el.closest(SITE_PARTS)) return false;
      if (inFilter(el) || inTypedForm(el, visible)) return false;
      return !/^(mailto|tel):/i.test(el.getAttribute("href") || "");
    });
    const links = controls.map((el) => (PLAIN.test(textOf(el)) ? destination(el) : null));
    const text = doc.body ? doc.body.innerText || doc.body.textContent || "" : "";
    const botCheck = !controls.length &&
      (CHECK_TITLE.test(doc.title) || CHECK_TEXT.test(text.slice(0, 3000)) || Boolean(doc.querySelector(CHECK_FRAME)));
    const link = links.length && links.every((l) => l === links[0]) ? links[0] : null;
    return { link, press: controls.length > 0, botCheck };
  }

  function watch(doc, appeared, then, { delay = 800, busy = () => false, life = 5 * 60000 } = {}) {
    const view = doc.defaultView;
    let timer = null;
    const observer = new view.MutationObserver(() => later());
    let end = null;
    const stop = () => {
      observer.disconnect();
      view.clearTimeout(timer);
      view.clearTimeout(end);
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
    observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "open", "aria-hidden"] });
    end = view.setTimeout(stop, life);
    later();
    return stop;
  }

  return { look, isForm, watch };
});
