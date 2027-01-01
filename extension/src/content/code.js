(function (root, factory) {
  const req = typeof require === "function";
  const deps = { text: req ? require("./text.js") : root.__jfh.text, submit: req ? require("./submit.js") : root.__jfh.submit };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { code: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, submit } = deps;
  const filled = (globalThis.__jfhCodeBoxes = globalThis.__jfhCodeBoxes || new WeakSet());

  const NOT_CODE = /\b(postal|postcode|zip|zipcode|country|area|dial(l?ing)?|referr?al|referrer|promo\w*|coupon|discount|invit\w*|requisition|employee)\b|\b(post|job|req) ?code\b/;
  const BARE = /^code( required)?$/;
  const OTHER_FIELD = /\b(phone|mobile|cell)( phone)? number\b|\be ?mail address\b|\bdate of birth\b|\bsocial security\b/;
  const CONTACT_FIRST = /^((your|work|home|primary) )*(phone|mobile|cell|telephone|e ?mail)\b(?! (((verification|security|confirmation|access|activation|one time|\d+ digit) )?(code|passcode)|otp)\b)/;
  const CHANNEL_CODE = /\b(sms|e ?mail) code\b|^code (from|sent to) (your )?(e ?mail|phone|sms|text)\b/;
  const HEADING = /^((your|work|home|primary) )*(phone|mobile|cell|telephone|e ?mail) (verification|confirmation|security)\b/;
  const PROMISE = /\bto (receive|get)\b|\bwe(['\s]ll| will)? (send|text|e ?mail)\b/;
  const NAMED = /code\b|\botp\b|\bone time (password|pin)\b/;
  const OTHER_AUTOCOMPLETE = /^(tel.*|email|cc-.*|bday.*|postal-code)$/;
  const NEARBY = 300;
  const TEXT_TYPES = new Set(["", "text", "tel", "number"]);
  const CONTROLS = "input:not([type='hidden']), select, textarea";
  const BOUNDARY = "form, dialog, [role='form'], [role='dialog']";

  function namesOther(words) {
    const other = words.search(OTHER_FIELD);
    const code = words.search(new RegExp(`${submit.PHRASE.source}|${CHANNEL_CODE.source}`));
    return other >= 0 && (code < 0 || other < code);
  }

  function promised(words) {
    const promise = words.search(PROMISE);
    return promise >= 0 && promise < words.search(NAMED);
  }

  const isCode = (words, names = words) => words.some((w) => [submit.PHRASE, CHANNEL_CODE, BARE].some((p) => p.test(w)))
    && !words.some((w) => NOT_CODE.test(w) || namesOther(w)) && !names.some((w) => CONTACT_FIRST.test(w) || promised(w));
  const otherKind = (el) => (el.getAttribute("autocomplete") || "").toLowerCase().split(/\s+/).some((t) => OTHER_AUTOCOMPLETE.test(t));
  const textLike = (el) => TEXT_TYPES.has((el.getAttribute("type") || "").toLowerCase());
  const free = (el) => !el.value && !el.readOnly && !submit.disabled(el);

  function groupOf(el) {
    for (let n = el.parentElement; n && n !== el.ownerDocument.body; n = n.parentElement) {
      if ([...n.querySelectorAll("input")].filter((i) => i.maxLength === 1).length >= 4) return n;
    }
    return null;
  }

  function groupWords(group, els) {
    const words = els.flatMap(submit.boxWords);
    let n = group;
    for (; ; n = n.parentElement) {
      words.push(...[n.getAttribute("aria-label"), n.id, n.getAttribute("name"),
        ...(n.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => id && n.ownerDocument.getElementById(id)?.textContent)].map(text.norm));
      const up = n.parentElement;
      if (n.matches(BOUNDARY) || !up || up === n.ownerDocument.body || text.norm(up.textContent).length > NEARBY || [...up.querySelectorAll(CONTROLS)].some((c) => !els.includes(c))) break;
    }
    words.push(text.norm(n.textContent));
    return words;
  }

  const groupNames = (group, els) => [...els.flatMap(submit.boxWords),
    ...[group.closest("[aria-label]")?.getAttribute("aria-label"), group.closest("fieldset")?.querySelector("legend")?.textContent]
      .map(text.norm).filter((w) => !HEADING.test(w))];

  const usable = (el) => textLike(el) && submit.onScreen(el) && !otherKind(el);

  function pinBoxes(el) {
    const form = el.closest("form.pin-code-verification");
    const els = form && el.matches("input.pin-code-input__input") ? [...form.querySelectorAll("input.pin-code-input__input")] : [];
    return els.length === 6 && els.every((one, i) => one.id === `pin-code-${i + 1}`) ? els : null;
  }

  const isPins = (box) => Boolean(box && pinBoxes(box.els[0]));

  function codeEls(el) {
    const pins = pinBoxes(el);
    if (pins) return pins;
    if (el.maxLength !== 1) return isCode(submit.boxWords(el)) ? [el] : null;
    const group = groupOf(el);
    const els = group ? [...group.querySelectorAll("input")].filter((i) => i.maxLength === 1 && usable(i) && groupOf(i) === group) : [];
    return els.length >= 4 && els.length <= 8 && isCode(groupWords(group, els), groupNames(group, els)) ? els : null;
  }

  function find(doc) {
    const found = [];
    const seen = new Set();
    for (const el of [...doc.querySelectorAll("input")].filter(usable)) {
      if (seen.has(el)) continue;
      const els = codeEls(el);
      if (!els) continue;
      els.forEach((one) => seen.add(one));
      if (pinBoxes(els[0]) && !els.every(usable)) return null;
      if (els.length > 1 && !pinBoxes(els[0]) && [...groupOf(els[0]).querySelectorAll("input")].some((i) => i.maxLength !== 1 && usable(i))) return null;
      if (els.every(free)) found.push({ els });
    }
    return found.length === 1 ? found[0] : null;
  }

  const isCodeBox = (el) => filled.has(el) || (el.tagName === "INPUT" && textLike(el) && !otherKind(el) && codeEls(el) !== null);

  function fill(box, code, setText) {
    const { els } = box;
    if (!code || !els.every((el) => el.isConnected && free(el))) return false;
    els.forEach((el) => filled.add(el));
    if (els.length === 1) {
      const max = els[0].maxLength;
      if (max > 0 && code.length > max) return false;
      setText(els[0], code);
      return els[0].isConnected && els[0].value === code;
    }
    if (code.length !== els.length) return false;
    els.forEach((el, i) => {
      if (el.value !== code[i]) setText(el, code[i]);
    });
    return els.every((el, i) => el.isConnected && el.value === code[i]);
  }

  return { find, fill, isCodeBox, isPins };
});
