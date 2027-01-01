(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { applyLink: api });
})(globalThis, function () {
  "use strict";

  const PLAIN = /^(apply( now| online| today)?( (for|to) (this|the) (job|position|role|opening|opportunity)( online)?)?|apply for (job|position|this))$/i;
  const MAY_SEND = /^(i['’]m interested|start (your |my )?application)$/i;
  const ONE_CLICK_FORM = /^https:\/\/jobs\.smartrecruiters\.com\/oneclick-ui\/company\/[^/?#]+\/publication\/[\w-]+([?#]|$)/;
  const SENDS_AT_ONCE = /^(easy|quick|1[- ]?click|one[- ]click) apply$/i;
  const APPLYING = /^apply\b(?! filters?\b| (with|via|using) (linkedin|indeed|seek|google|facebook|xing|glassdoor|ziprecruiter|handshake)\b)/i;
  const BOX_EDGE = "section, dialog, main, [role='main'], [role='dialog']";
  const SITE_PARTS = "nav, [role='navigation'], [role='banner'], [role='contentinfo']";
  const JOB_PARTS = "main, article, section, [role='main']";
  const CONTROLS = "a, button, input[type='button'], input[type='submit'], [role='button']";
  const FILTERS = /filters|filter[_-]?(panel|bar|form|menu|group|container|section|drawer|modal|option)|facet|refine/i;
  const APPLICATION = /\b(first|last|full|legal|given|family|sur)[\s_-]*name\b|^\s*name\b|r[eé]sum[eé]|\bcv\b/i;
  const CHECK_TITLE = /^\s*just a moment|attention required|are you (a )?(human|robot)|verify (that )?you are|security check\b|human verification/i;
  const CHECK_TEXT = /(verify|verifying|confirm|checking)( that)? (you are|you['’]re|you) (a )?(human|not a (ro)?bot)|checking (your browser|if the site connection is secure)|press (&|and) hold|complete the (captcha|security check)/i;
  const CHECK_FRAME = "iframe[src*='challenges.cloudflare.com'], iframe[src*='captcha-delivery.com'], #challenge-form";

  function isForm(fields) {
    return fields.some((d) => (d.kind === "file" && !d.siteMatch) || d.kind === "password" ||
      [d.label, d.aria, d.placeholder, d.name, d.autocomplete].some((s) => APPLICATION.test(s || "")));
  }

  /**
   * Whether the page's own fields are the application. Not when the page
   * embeds one from a hiring system (T-Rex Solutions' careers page has a small
   * form of its own beside Greenhouse's), unless its own form takes a file.
   */
  function ownForm(fields, embedded) {
    return !embedded.length || fields.some((d) => (d.kind === "file" && !d.siteMatch) || d.kind === "password");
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

  function inSitePart(el) {
    if (el.closest(SITE_PARTS)) return true;
    const part = el.closest("header, footer");
    return Boolean(part) && !part.closest(JOB_PARTS);
  }

  function holdsTypedBox(boxes, visible) {
    return Array.from(boxes).some((box) =>
      (box.tagName === "TEXTAREA" || (box.tagName === "INPUT" && ["text", "email", "tel", "url"].includes(box.type))) &&
      !box.readOnly && !box.disabled && visible(box));
  }

  function submitsTyped(el, visible) {
    const form = el.form || el.closest("form");
    if (form) return holdsTypedBox(form.elements, visible);
    if (destination(el)) return false;
    for (let n = el.parentElement; n && n !== el.ownerDocument.body; n = n.parentElement) {
      if (holdsTypedBox(n.querySelectorAll("input, textarea"), visible)) return true;
      if (n.matches(BOX_EDGE)) break;
    }
    return false;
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
    if (url.protocol !== "https:" || el.hasAttribute("download") || el.hasAttribute("data-method") || /\.(pdf|docx?|rtf|odt|zip)$/i.test(url.pathname)) return null;
    url.hash = "";
    const here = new URL(el.ownerDocument.location.href);
    here.hash = "";
    return url.href === here.href ? null : url.href;
  }

  function opensForm(el) {
    const to = destination(el);
    return el.ownerDocument.location.hostname === "jobs.smartrecruiters.com" && /^i['’]m interested$/i.test(textOf(el)) && ONE_CLICK_FORM.test(to || "") ? to : null;
  }

  function look(doc, fields, visible) {
    if (isForm(fields)) return null;
    const shown = Array.from(doc.querySelectorAll(CONTROLS)).filter((el) => visible(el) && !inSitePart(el));
    const rivals = shown.filter((el) => APPLYING.test(labelOf(el)) || SENDS_AT_ONCE.test(labelOf(el)));
    const controls = shown.filter((el) => {
      const label = labelOf(el);
      if (!(PLAIN.test(label) || MAY_SEND.test(label) || SENDS_AT_ONCE.test(label)) || inFilter(el)) return false;
      return !/^(mailto|tel):/i.test(el.getAttribute("href") || "");
    });
    const links = controls.map((el) => (PLAIN.test(textOf(el)) ? destination(el) : opensForm(el)));
    const text = doc.body ? doc.body.innerText || doc.body.textContent || "" : "";
    const botCheck = !controls.length &&
      (CHECK_TITLE.test(doc.title) || CHECK_TEXT.test(text.slice(0, 3000)) || Boolean(doc.querySelector(CHECK_FRAME)));
    const unsafe = [...controls, ...rivals].some((el) => SENDS_AT_ONCE.test(labelOf(el)) || submitsTyped(el, visible));
    const agreed = links.length && links.every((l) => l === links[0]) && rivals.every((el) => destination(el) === links[0]);
    const link = !unsafe && agreed ? links[0] : null;
    return { link, press: !unsafe && controls.length > 0, botCheck };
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

  return { look, isForm, ownForm, watch };
});
