// Auto Apply's two settings on the form (Settings > Auto Apply on the web app,
// GET /autofill/me's `auto_apply`):
//
// Terms boxes: a box that only accepts the site's terms, its privacy
// policy or the processing of the applicant's data is ticked for them. A box
// that states a fact about the applicant (that the answers are true, that
// they can work here, their age, a background check, an EEO answer, a
// signature) is never ticked: only their own saved answer can say that. Nor
// is a marketing, SMS or "future roles" opt-in.
//
// Submit for me: once Auto Apply's queue has filled a job's form with
// nothing left for the applicant, the form's one final Submit is pressed
// for them. Never on a page with a bot check, a password box (an account
// form), a Workday form (several steps), or more or fewer than one final
// Submit. Auto Apply, which the person allows first, also
// presses a Workday step's Save and Continue once, and Workday's Submit.
// The presses in this file are the only clicks in src/ outside fill.js's
// safeClick (test/never-submit.test.js).
(function (root, factory) {
  const req = typeof require === "function";
  const deps = { text: req ? require("./text.js") : root.__jfh.text, scan: req ? require("./scan.js") : root.__jfh.scan };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { submit: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, scan } = deps;

  const MAX_LABEL = 300;

  // What a box accepts that is the site's to set: its terms, its privacy
  // policy, the processing or keeping of the applicant's data.
  const TERMS = new RegExp([
    "\\bterms\\b",
    "\\bconditions of use\\b",
    "\\bprivacy (polic(y|ies)|notice|statement|terms|acknowledge?ment|consent)\\b",
    "\\b(user|candidate|applicant|customer|service|site|website|account) agreement\\b",
    "\\bacceptable use\\b",
    "\\blegal (notice|terms)\\b",
    "\\bdisclaimer\\b",
    "\\belectronic communications? policy\\b",
    "\\bmy (personal )?data (will|may) be\\b",
    "\\b(candidate|applicant|recruitment|recruiting) privacy\\b",
    "\\bdata (processing|protection|privacy|retention)\\b",
    "\\b(processing|storage|retention|collection|use) of (my |your )?(personal )?(data|information)\\b",
    "\\b(process|store|retain|collect|use) (my |your )?(personal )?(data|information)\\b",
    "\\bpersonal (data|information)\\b",
    "\\bgdpr\\b",
    "\\bcookie policy\\b",
  ].join("|"), "i");

  // A fact about the applicant, an answer only they can give.
  const FACT = new RegExp([
    "\\bcertif", "\\battest", "\\baccura(te|cy)\\b", "\\btrue\\b", "\\btruthful", "\\b(information|answers?|details|statements?|everything)\\b.{0,40}\\bcorrect\\b", "\\bcontrolled substance", "\\bliabilit", "\\bweekends?\\b", "\\bovertime\\b", "\\bcorrect and complete\\b", "\\bcomplete and correct\\b",
    "\\bfalsif", "\\bmisrepresent", "\\bomission",
    "\\bauthori[sz]ed to work\\b", "\\bright to work\\b", "\\b(meet|satisfy|fulfil+)\\b.{0,40}\\b(requirement|qualification|criteria)", "\\bconsumer report", "\\bauthori[sz]e\\b(?! ((\\S+ ){1,6}?to (process|collect|store|use|retain|keep)|(the )?(processing|collection|storage|use) of)\\b)", "\\bauthori[sz]ation to\\b", "\\b(previous|former|past|prior) employers?\\b", "\\bauthori[sz]e\\b.*\\b(releas|verif|obtain|contact|investigat)", "\\beligib", "\\bsponsor", "\\bvisa\\b", "\\bcitizen",
    "\\b(18|eighteen|21)\\b", "\\bage\\b", "\\bover the age\\b",
    "\\bbackground (check|screen|investigation)", "\\bcriminal\\b", "\\bdrug\\b", "\\bcredit (check|report)", "\\breference check",
    "\\bveteran", "\\bdisabilit", "\\bself[- ]?identif", "\\bgender\\b", "\\brace\\b", "\\bethnic", "\\bhispanic\\b", "\\beeo\\b",
    "\\bsignature\\b", "\\bsign(ing|ed)?\\b", "\\be-?sign", "\\bdeclar", "\\bswear\\b", "\\boath\\b", "\\bunder penalty\\b",
    "\\bnon[- ]?compete\\b", "\\barbitration\\b", "\\bwaive",
    "\\brelocat", "\\btravel\\b", "\\bshift", "\\bonsite\\b", "\\bin[- ]office\\b",
  ].join("|"), "i");

  // Something the applicant would sign up for, never part of applying.
  const OPT_IN = new RegExp([
    "\\bmarketing\\b", "\\bnewsletter", "\\bmailing list", "\\bhear (about|from)\\b", "\\bjoin our\\b", "\\bsms\\b", "\\btext (message|messages|me)\\b", "\\btexts\\b", "\\bwhatsapp\\b",
    "\\breceiv(e|ing)\\b", "\\b(send|e-?mail|message) me\\b", "\\bsending me\\b", "\\bemails? from\\b", "\\brecommendations?\\b",
    "\\bfuture (opportunit|job|role|position|opening|vacanc)", "\\bother (opportunit|jobs|roles|positions|openings)",
    "\\btalent (community|network|pool|pipeline)", "\\bjob alerts?\\b", "\\bpromotion", "\\boffers\\b",
    "\\bkeep me (informed|updated|posted)\\b", "\\bcontact(ed| me)\\b(?! (about|regarding|concerning|in connection with) (this|my|the) (application|role|position|job)\\b)", "\\bcalls?\\b", "\\bphone\\b",
    "\\bauto-?dial", "\\bprerecorded\\b", "\\bsubscribe", "\\bupdates? (about|on|from)\\b",
    "\\bevents?\\b", "\\bsurvey", "\\bshare (my )?(data|information|profile) with (third|other|partner)",
    "\\bthird[- ]part", "\\b(our|its|their|your|and|other|business|trusted|selected|marketing) partners?\\b", "\\baffiliates?\\b",
    "\\bremember me\\b", "\\b(keep|stay) (me )?(signed|logged) ?in\\b",
  ].join("|"), "i");

  const REFUSAL = /\b(not|don['\u2019]?t|doesn['\u2019]?t|opt(ing|ed)?[- ]?out|unsubscribe|declin(e|ing)|refus(e|ing)|object(ing)? to|withdraw(ing)?|revok(e|ing)|disagree)\b/i;

  const RIGHTS = /\bif (you|i) (do not|don['\u2019]?t) (agree|accept|consent)\b[^.;,]*, (please )?(do not|don['\u2019]?t) (apply|submit|continue|proceed)\b|\b(may|can|right to|free to) (also )?(withdraw|revoke|object)\b((?!\b(and|but|not|don)\b)[^.;,])*/gi;

  const HISTORY = /\b(never|previously|formerly|ever been|worked (for|at)|employed|(current|former|previous) employee|convict(ed|ion)?|felony|terminated|dismissed|fired|debarred|relative|related to)\b/i;

  const CONDITIONS = /\bnights?\b|\bholidays?\b|\b(physical|medical) (exam|test|screen|check)|\bfingerprint|\bpolygraph|\blie detector|\bsalary\b|\bwages?\b|[$\u00a3\u20ac] ?\d|\brepay|\bnon[- ]?solicit|\bowns?\b|\bownership\b|\bintellectual property\b|\bunpaid\b|\bat[- ]will\b|\bown work\b|\bconflicts? of interest\b|\bdriver['\u2019]?s licen[cs]e/i;

  const READING = "(?:read|reviewed|received|underst(?:an|oo)d|been (?:informed|given|provided|told)|(?:the|a) right|(?:carefully|fully|completely|now|also) )";
  const STATES_I = new RegExp([
    "\\bi (?!(?:(?:also|hereby|fully|freely|voluntarily|expressly|explicitly|further|carefully|completely|do|have) )*",
    `(?:${READING}|agreed?|accept(?:ed)?|consent(?:ed)?|acknowledged?|confirm(?:ed)?|know|give|given|grant|allow|permit|authori[sz]e|provided?|submit(?:ted)?|shared?|entere?d?|upload(?:ed)?|sen[dt]|apply|click|check|tick|continue|proceed`,
    "|may\\b|can (?:withdraw|revoke|object|opt|request|access|change|contact|unsubscribe|ask)|will be (?:contacted|asked|informed)|am (?:aware|giving|agreeing|consenting|accepting)|want to (?:create|agree|continue)))",
  ].join(""), "i");
  const STATES_YOU = new RegExp(`\\b(?:that|and|confirm|acknowledge|agree) you (?:are(?! aware)|have(?! ${READING})|hold|possess|live|reside|meet|speak|can(?! (?:withdraw|revoke|object|opt|request|access|change|contact|unsubscribe|ask)))\\b`, "i");
  const STATES_AND = new RegExp(`\\band (?:am(?! aware)|hold|possess|reside|live|have(?! ${READING}))\\b`, "i");

  function statesFact(words) {
    const said = words.replace(/\b(i|you)['\u2019](m|re|ve|ll)\b/gi, (_, who, end) => `${who} ${{ m: "am", re: "are", ve: "have", ll: "will" }[end.toLowerCase()]}`);
    return [CONDITIONS, STATES_I, STATES_YOU, STATES_AND].some((one) => one.test(said));
  }

  const UNREADABLE = 3000;

  const BARE = /^\W*(yes|ok(ay)?|confirmed|(yes,? )?(i )?(have read and )?(agree|accept|consent|acknowledge|confirm|understand)( ?(\/|and|&) ?(i )?(agree|accept|consent|acknowledge|confirm|understand))?)\W*$/i;

  /** The box's words as a person reads them. */
  function labelOf(d) {
    return text.display(String((d && (d.label || d.aria)) || "")).replace(/\s+/g, " ").trim();
  }

  function around(el) {
    for (let n = el && el.parentElement, i = 0; n && i < 3 && !/^(FORM|BODY)$/.test(n.tagName); n = n.parentElement, i++) {
      if (n.querySelectorAll("input[type='checkbox']").length > 1) break;
      const words = String(n.textContent || "").replace(/\s+/g, " ").trim();
      if (words.length > 40) return words;
    }
    return "";
  }

  const READ_AND_ACCEPT = /\bi (hereby )?(certify|attest|declare|confirm) (that )?i have (carefully |fully )?(read|reviewed)\b,?( and)?( (fully |completely )?(understand|understood)\b,?)?( and)? (accept|agree)\b/i;

  const DECLARES_READ = /\byou (will )?declare that you (have )?read and understand\b/i;

  /** Whether a consent box only accepts the site's terms, privacy policy or data processing. */
  function termsBox(label, el) {
    const said = String(label || "").replace(/\s+/g, " ").trim().replace(READ_AND_ACCEPT, "I accept").replace(DECLARES_READ, "I accept");
    const words = BARE.test(said) ? around(el) : said;
    return words.length <= UNREADABLE && TERMS.test(words) && ![FACT, OPT_IN, HISTORY].some((no) => no.test(words)) && !statesFact(words) && !REFUSAL.test(words.replace(RIGHTS, " "));
  }

  const AGREES = /\b(agree|consent|accept|acknowledge)\b|\bi understand that .{0,60}\buses? (ai|artificial intelligence)\b/i;
  const MARKETING = /\bmarketing\b|\bnewsletter|\bpromotion|\boffers\b|\bjob alerts?\b|\btalent (community|network|pool|pipeline)|\b(future|other) (opportunit|job|role|position|opening|vacanc)|\bthird[- ]part|\b(our|other|trusted) partners?\b|\bremember me\b|\b(keep|stay) (me )?(signed|logged) ?in\b/i;
  const ABOUT_APPLYING = /\b(your|my|this|the) (job |employment )?(application|candidacy)\b/i;
  const ABOUT_ACCOUNT = /\b(creat(e|ing)|creation of|open(ing)?|set(ting)? up|register(ing)? for) (an?|my|this|the|your) ([\w-]+ ){0,2}(account|profile)\b/i;
  const NAMED_TERMS = /(createAccountCheckbox|agreementCheckbox|acceptTermsAndAgreements)$/;
  const namedTerms = (el) => Boolean(el) && [el.id, el.getAttribute("name"), el.getAttribute("data-automation-id")].some((name) => NAMED_TERMS.test(name || ""));
  const CAN_STOP = /\b(reply|text|send|you (may|can)|to)\b[^.;]*\b(stop|opt[- ]?out|unsubscribe)\b[^.;]*|\b(consent|this) is not (a |an )?(condition|require)[^.;]*/gi;
  const RELATED = /\brelated to (my|your|this|the) (job |employment )?(application|candidacy)\b/gi;
  const SWORN = /\bcertif|\battest|\bunder penalty\b|\bsignature\b|\barbitrat|\bwaive|\bbackground (check|screen|investigation)|\bnon[- ]?compete\b/i;
  const SECRET = /\bnon[- ]?disclosure\b/i;

  const OWN_AI = /\b(your|my) own words\b|\b(rules|guidelines?|policy) (for|on|about) (using|the use of) (ai|artificial)|\buse of (ai|artificial)\b.{0,80}\b(disqualif|prohibit|reject)|\b(your|my) (own )?(ai\b|use of (generative |gen )?(ai|artificial|llm|chatgpt)\b)|\b(ai|llm|chatgpt)[- ](generated|written|assisted)\b|\b(without|not|never|avoid|minimi[sz]e|refrain|no)\b[^.]{0,60}\b(ai|llms?|chatgpt|artificial intelligence)\b/i;

  function onlyAgrees(words) {
    const rest = words.replace(RIGHTS, " ").replace(CAN_STOP, " ").replace(RELATED, " application ");
    return AGREES.test(words) && ![FACT, HISTORY, MARKETING, SWORN, REFUSAL, OWN_AI].some((no) => no.test(rest)) && !statesFact(rest);
  }

  /** Whether a box only agrees to something the person must accept to apply or sign up: never a fact, a refusal or marketing. */
  function agreementBox(label, el, required, asked = "") {
    const said = String(label || "").replace(/\s+/g, " ").trim();
    const above = String(asked || "").replace(/\s+/g, " ").trim();
    if (SECRET.test(`${said} ${above}`) && !required) return false;
    if (OWN_AI.test(said) || [SWORN, OWN_AI].some((no) => no.test(above))) return false;
    const bare = BARE.test(said);
    if (bare && above && (termsBox(above) || (required && SAYS_AGREE.test(said) && SITE_RULE.test(above) && onlyAgrees(`${above} ${AGREES.test(said) ? said : "I accept"}`)))) return true;
    if (termsBox(label, el)) return true;
    const words = bare ? around(el) : said;
    const must = required || namedTerms(el);
    return words.length <= UNREADABLE && onlyAgrees(words) && ((must && !bare) || ABOUT_APPLYING.test(words) || ABOUT_ACCOUNT.test(words));
  }

  const SAYS_AGREE = /\b(agree|accept|consent|acknowledge|confirm)\b/i;
  const SITE_RULE = /\b(policy|notice|data|collect information)\b/i;
  const TERMS_TITLE = /^(\w+ ){0,4}(privacy|terms)( (and|of|policy|notice|statement|consent|acknowledge?ment|conditions|use|service|terms|privacy))*\W*$/i;
  const READ_TERMS = /\b(confirm|acknowledge|agree|accept|consent|have read|receipt)\b/i;

  /** The same for an agreement asked as a list with Yes and No. */
  function agreementQuestion(label) {
    const said = String(label || "");
    return onlyAgrees(said) || ((TERMS_TITLE.test(said) || READ_TERMS.test(said)) && !OWN_AI.test(said) && !SWORN.test(said) && termsBox(said));
  }

  /** Whether a list or a box that only says Yes asks about the site's terms or privacy policy. */
  function asksTerms(label) {
    const said = String(label || "");
    return TERMS.test(said) && (TERMS_TITLE.test(said) || READ_TERMS.test(said));
  }

  const TEXTS = /\bsms\b|\btext(ing)?[- ]?(messag\w*|updates?|communications?|notifications?|alerts?|reminders?|me|you)\b|\btexts\b|\b(via|by|or|and) text\b/i;
  const ASKS_TO_TEXT = /\b(agree(ment)?|consent|opt(ing)?[- ]?in|receiv(e|ing)|updates)\b|\b(send|text|message|notify|update) (me|you)\b/i;
  const MORE_THAN_TEXTS = /\b(e-?mails?|calls?|whatsapp|by phone|experience\w*|able|capable|can you|prefer\w*)\b/i;
  const TEXT_ADS = /\b(job|career|employment|internship|new|similar|relevant|more) (opportunit\w*|openings?|matches|recommendations?|alerts?|postings?)\b|\badvertis|\bdeals\b|\bdiscounts?\b|\bnews\b|\bevents?\b|\bsurveys?\b|\bsolicit|\bcoupons?\b/i;
  const TEXTS_CAN_STOP = /\b(you (may|can)|to) (also |always )?(opt[- ]?out|unsubscribe)\b|\bopt[- ]?out (at )?any ?time\b|\b(consent|this) is not (a |an )?(condition|require)[^.;?!]*/gi;

  function textsAnswer(label, el, saved) {
    const said = String(label || "").replace(/\s+/g, " ").trim();
    const words = el && BARE.test(said) ? around(el) : said;
    if (!saved || !TEXTS.test(words)) return null;
    const rest = words.replace(RIGHTS, " ").replace(TEXTS_CAN_STOP, " ").replace(/\brelated to\b/gi, "about");
    const onlyTexts = ASKS_TO_TEXT.test(rest) && ![FACT, HISTORY, SWORN, REFUSAL, OWN_AI, MORE_THAN_TEXTS].some((no) => no.test(rest))
      && !words.split(/(?<=[.!?])\s+/).some((s) => TERMS.test(s) && AGREES.test(s));
    if (saved === "no") return onlyTexts ? "no" : "leave";
    if (MARKETING.test(words) || TEXT_ADS.test(words)) return "leave";
    return onlyTexts ? "yes" : null;
  }

  const AGREE = /^(yes,? )?(i )?(agree|accept|consent|acknowledge)\W*$/i;
  const COOKIES = /\bcookies?\b/i;

  /**
   * The I Agree of an open privacy or terms notice, or null. Never one that
   * asks anything else, states a fact about the applicant or is about cookies.
   */
  function noticeButton(doc) {
    for (const box of doc.querySelectorAll("dialog, [role='dialog'], [role='alertdialog'], [aria-modal='true']")) {
      if (!shown(box) || box.querySelector("input:not([type='hidden']), select, textarea, iframe")) continue;
      const buttons = [...box.querySelectorAll("button, [role='button']")].filter((el) => AGREE.test(wordsOf(el)) && !disabled(el) && shown(el));
      if (buttons.length !== 1) continue;
      const heading = doc.getElementById(box.getAttribute("aria-labelledby") || "") || box.querySelector("h1, h2, h3, [role='heading']");
      const title = heading ? wordsOf(heading) : "";
      const text = box.cloneNode(true);
      text.querySelectorAll("button, [role='button'], style, script").forEach((n) => n.remove());
      const all = String(text.textContent || "").replace(/\s+/g, " ").trim();
      const from = all.search(/by (clicking|selecting|pressing|choosing|accepting|agreeing|continuing)\b/i);
      const said = from >= 0 ? all.slice(from) : title;
      if (!TERMS.test(said) || SWORN.test(all) || SECRET.test(all) || COOKIES.test(`${title} ${said}`) || REFUSAL.test(said)) continue;
      if ([FACT, OPT_IN, HISTORY].some((no) => no.test(said))) continue;
      return { el: buttons[0], box, title: title || "Privacy notice", said };
    }
    return null;
  }

  // A final Submit says it sends the application, and nothing else.
  const FINAL = /^(submit|submit (my |your |the |this )?application|send (my |your |the )?application|apply|apply now|submit and apply|complete (my |your )?application|finish and submit)$/i;

  // Signs of a bot check; the applicant does those.
  const BOT_FRAME = /recaptcha|hcaptcha|turnstile|challenges\.cloudflare\.com|arkoselabs|funcaptcha|geetest|captcha/i;
  const BOT_SELECTOR = [
    ".g-recaptcha", ".h-captcha", ".cf-turnstile", "[data-sitekey]", "[name='g-recaptcha-response']",
    "[name='h-captcha-response']", "[name='cf-turnstile-response']", "[id*='captcha' i]", "[class*='captcha' i]",
  ].join(",");

  function shown(el) {
    if (typeof el.checkVisibility === "function") return el.checkVisibility();
    const W = el.ownerDocument.defaultView;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (n.hidden) return false;
      const s = W.getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden") return false;
    }
    return true;
  }

  function wordsOf(el) {
    const raw = el.tagName === "INPUT" ? el.value || el.getAttribute("aria-label") || "" : el.textContent || el.getAttribute("aria-label") || "";
    return String(raw).replace(/\s+/g, " ").trim();
  }

  function disabled(el) {
    return el.disabled || el.getAttribute("aria-disabled") === "true";
  }

  function botCheck(doc) {
    return Boolean(doc.querySelector(BOT_SELECTOR))
      || [...doc.querySelectorAll("iframe")].some((f) => BOT_FRAME.test(f.getAttribute("src") || "") || BOT_FRAME.test(f.getAttribute("title") || ""));
  }

  /** Why the page's Submit stays the applicant's, or null when it can be pressed for them. */
  function blocked(doc, handsOff = false) {
    if (botCheck(doc)) return "bot_check";
    if ([...doc.querySelectorAll("input[type='password']")].some(shown)) return "account";
    if (handsOff) {
      const boxes = boxesOf(doc);
      if (asksCode(boxes)) return "code";
      return typing(doc, boxes) ? "typing" : null;
    }
    const host = (doc.defaultView && doc.defaultView.location && doc.defaultView.location.hostname) || "";
    if (/\.(myworkdayjobs|myworkdaysite)\.com$/i.test(host) || doc.querySelector("[data-automation-id='pageFooterNextButton'], [data-automation-id='bottom-navigation-next-button']")) return "steps";
    return null;
  }

  // "Apply" alone is also a posting page's button that only opens the form,
  // so it counts as the final Submit only inside a form.
  const OPENS_FORM = /^apply( now)?$/i;

  /** The page's one final Submit control, or null when there is none or more than one. */
  function finalSubmit(doc) {
    const found = [...doc.querySelectorAll("button, input[type='submit'], [role='button']")]
      .filter((el) => FINAL.test(wordsOf(el)) && !disabled(el) && shown(el))
      .filter((el) => !OPENS_FORM.test(wordsOf(el)) || Boolean(el.closest("form")));
    return found.length === 1 ? found[0] : null;
  }

  /** Whether Submit for me may press this page's Submit: one final Submit and nothing that is the applicant's. */
  function canSubmit(doc, handsOff = false) {
    return !blocked(doc, handsOff) && Boolean(finalSubmit(doc));
  }

  /**
   * Presses the page's final Submit, checked again at the press. Answers
   * whether it pressed. `before` runs first (the submit watcher's attempt).
   */
  function pressSubmit(doc, before, handsOff = false) {
    if (!canSubmit(doc, handsOff)) return false;
    const el = finalSubmit(doc);
    if (typeof before === "function") before();
    el.click();
    return true;
  }

  const NEXT = /^(save and continue|save & continue|continue|next)$/i;

  function moreSteps(doc) {
    const said = scan.allElements(doc)
      .filter((el) => el.matches("button, input[type='submit'], [role='button']") && shown(el))
      .map((el) => wordsOf(el) || (el.getRootNode().host ? wordsOf(el.getRootNode().host) : ""));
    return said.some((words) => NEXT.test(words)) && !said.some((words) => FINAL.test(words) && !OPENS_FORM.test(words));
  }

  const pressedSteps = (globalThis.__jfhPressedSteps = globalThis.__jfhPressedSteps || new WeakMap());

  function emailStep(doc) {
    const cancel = doc.querySelector("form [data-qa='emailVerificationCancelButton']");
    return cancel ? cancel.closest("form") : null;
  }

  function nextButton(doc) {
    const email = emailStep(doc);
    const found = [...(email ? email.querySelectorAll("button[type='submit']") : doc.querySelectorAll("[data-automation-id='pageFooterNextButton'], [data-automation-id='bottom-navigation-next-button']"))]
      .filter((el) => NEXT.test(wordsOf(el)) && !disabled(el) && shown(el));
    return found.length === 1 ? found[0] : null;
  }

  function stepOf(doc) {
    if (emailStep(doc)) return "email";
    const n = doc.querySelector("[data-automation-id='progressBarActiveStep'], [data-automation-id='pageHeader']");
    return n ? wordsOf(n) : "";
  }

  function canContinue(doc) {
    const step = stepOf(doc);
    return Boolean(step) && !(pressedSteps.get(doc) || new Set()).has(step) && !blocked(doc, true) && Boolean(nextButton(doc));
  }

  function pressNext(doc) {
    if (!canContinue(doc)) return false;
    pressedSteps.set(doc, (pressedSteps.get(doc) || new Set()).add(stepOf(doc)));
    nextButton(doc).click();
    return true;
  }

  const CREATE = /^(create (an |my |your )?account|create account and continue|register( now)?|sign up( now)?)$/i;
  const CODE = /one[- ]time|\botp\b|passcode|\b(verification|security|confirmation|access|activation) code\b|\benter (the |your )?code\b|^code\b/i;

  const PHRASE = /\b(verification|security|confirmation|access|activation|one time) code\b|\bdigit code\b|pass ?code|\botp\b|\bone time (password|pin)\b|\benter (the |your )?code\b/;

  function createButton(scope) {
    const found = [...scope.querySelectorAll("button, input[type='submit'], input[type='button'], [role='button']")]
      .filter((el) => el.getAttribute("data-automation-id") !== "click_filter")
      .filter((el) => CREATE.test(wordsOf(el)) && !disabled(el) && shown(el));
    return found.length === 1 ? found[0] : null;
  }

  const TYPING_MS = 5000;
  const typedAt = (globalThis.__jfhTypedAt = globalThis.__jfhTypedAt || new WeakMap());

  function watchTyping(doc, trusted = (e) => e.isTrusted) {
    doc.addEventListener("input", (e) => {
      if (!globalThis.__jfhOwnClick && trusted(e) && e.target) typedAt.set(e.target, Date.now());
    }, true);
    for (const type of ["click", "keydown"]) {
      doc.addEventListener(type, (e) => {
        if (!trusted(e) || e.key === "Tab" || !e.target || !e.target.closest) return;
        const list = e.target.closest("button[aria-haspopup='listbox'], [data-automation-id='multiSelectContainer']");
        const box = list && (list.matches("button") ? list : list.querySelector("input"));
        if (box) typedAt.set(box, Date.now());
      }, true);
    }
  }

  if (globalThis.document && !globalThis.__jfhWatching) {
    globalThis.__jfhWatching = true;
    watchTyping(globalThis.document);
  }

  const typed = (el) => typedAt.has(el);

  function typing(doc, boxes) {
    const at = doc.activeElement;
    return boxes.some((el) => (el === at && typedAt.has(el) && !/^(checkbox|radio|button|submit|reset)$/.test(el.type))
      || Date.now() - typedAt.get(el) < TYPING_MS);
  }

  function emptyField(d, scope) {
    return ["listbox", "combobox", "buttons"].includes(d.kind) ? !scan.filledNow(d) : empty(d.el, scope);
  }

  function empty(el, scope) {
    if (el.type === "radio") return ![...scope.querySelectorAll("input[type='radio']")].some((r) => r.name === el.name && r.checked);
    return el.type === "checkbox" ? !el.checked : !String(el.value || "").trim();
  }

  const SIGN_IN = /^(sign|log) ?in$/i;

  function signInButton(scope) {
    const found = [...scope.querySelectorAll("button, input[type='submit'], input[type='button'], [role='button']")]
      .filter((el) => el.getAttribute("data-automation-id") !== "click_filter")
      .filter((el) => SIGN_IN.test(wordsOf(el)) && !disabled(el) && shown(el));
    return found.length === 1 ? found[0] : null;
  }

  const boxesOf = (scope) => [...scope.querySelectorAll("input, select, textarea")].filter((el) => el.type !== "hidden" && shown(el));

  const boxWords = (el) => [el.getAttribute("autocomplete"), el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder"),
    ...[...(el.labels || [])].map((l) => l.textContent),
    ...(el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => id && el.ownerDocument.getElementById(id)?.textContent)].map(text.norm);

  const asksCode = (boxes) => boxes.some((el) => el.autocomplete === "one-time-code" || [el.name, el.id, el.getAttribute("aria-label"), el.labels && el.labels[0] && el.labels[0].textContent]
    .some((words) => CODE.test(String(words || "").trim())) || boxWords(el).some((words) => PHRASE.test(words)));

  const onScreen = (el, more) => shown(el) && (typeof el.checkVisibility !== "function"
    || el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true, ...more }));

  function notSavedAccount(doc, found, saved, boxes) {
    if (botCheck(doc)) return "this page has a CAPTCHA or bot check";
    if (asksCode(boxes)) return "it asks for a code";
    const login = saved.login.toLowerCase();
    if (![found.login, found.confirmLogin].filter(Boolean).every((d) => d.el.value.trim().toLowerCase() === login)
      || !found.passwords.every((d) => d.el.value === saved.password)) return "the email or password boxes don't hold your saved account";
    return null;
  }

  function signInBlocked(doc, found, saved) {
    if (!found || found.mode !== "signin" || !found.login || !found.passwords.length || !saved || found.scope === doc) return "it isn't a Sign In form HireLoop filled";
    if (pageSays(doc)) return "the page shows an error";
    const boxes = boxesOf(found.scope);
    const wrong = notSavedAccount(doc, found, saved, boxes);
    if (wrong) return wrong;
    if (typing(doc, boxes)) return "you're typing in the form";
    return signInButton(found.scope) ? null : "there isn't exactly one Sign In button";
  }

  function createBlocked(doc, found, saved, results) {
    if (!found || found.mode !== "signup" || !found.login || !saved || found.scope === doc) return "it isn't a Create Account form HireLoop filled";
    const boxes = boxesOf(found.scope);
    const wrong = notSavedAccount(doc, found, saved, boxes);
    if (wrong) return wrong;
    const mine = (results || []).filter((r) => r.d && r.d.el && found.scope.contains(r.d.el));
    if (mine.some((r) => r.key === "consent" && agreementBox(labelOf(r.d), r.d.el, r.d.required, r.d.section) && !r.d.el.checked)) return "the terms box isn't ticked";
    if (boxes.some((el) => (el.required || el.getAttribute("aria-required") === "true") && empty(el, found.scope))
      || mine.some((r) => r.d.required && ["needs", "question"].includes(r.status) && emptyField(r.d, found.scope))
      || found.scope.querySelector("input:invalid, select:invalid, textarea:invalid")) return "a required box is still empty or wrong";
    if (typing(doc, boxes)) return "you're typing in the form";
    return createButton(found.scope) ? null : "there isn't exactly one Create Account button";
  }

  const filterOver = (el) => [...el.parentElement.children].find((c) => c.getAttribute("data-automation-id") === "click_filter" && wordsOf(c) === wordsOf(el));

  const PIN_FORM = "form.pin-code-verification";
  const ONLY_VERIFY = /^verify$/i;

  const VERIFY = /^(submit code|(verify|confirm|continue)( and continue| ((my|your|the) )?(code|e-?mail|account|address|email address|email code|verification code))?)$/i;

  function verifyButton(scope) {
    const found = [...scope.querySelectorAll("button, input[type='submit'], input[type='button'], [role='button']")]
      .filter((el) => el.getAttribute("data-automation-id") !== "click_filter")
      .filter((el) => (scope.matches(PIN_FORM) ? ONLY_VERIFY : VERIFY).test(wordsOf(el)) && !disabled(el) && onScreen(el, { opacityProperty: true }));
    return found.length === 1 ? found[0] : null;
  }

  const codeScope = (box) => box.els[0].closest("form, dialog, [role='form'], [role='dialog']");

  const fillable = (el) => onScreen(el) && !/^(submit|button|image|reset|checkbox)$/.test(el.type) && !el.readOnly && !disabled(el)
    && !((el.type === "email" || el.getAttribute("autocomplete") === "email") && el.value);

  function verifyBlocked(doc, box) {
    if (!box || !box.els.length) return "there is no code box";
    const scope = codeScope(box);
    if (!scope || !box.els.every((el) => scope.contains(el))) return "the code box isn't in a form HireLoop can check";
    if (botCheck(doc)) return "this page has a CAPTCHA or bot check";
    if (!box.els.every((el) => el.value)) return "the code box is empty";
    const boxes = boxesOf(scope);
    if (boxes.some((el) => el.type === "password")) return "the form also asks for a password";
    const custom = [...scope.querySelectorAll("[role='combobox'], [role='listbox'], [contenteditable]:not([contenteditable='false'])")]
      .filter((el) => !el.matches("input, select, textarea"));
    if (boxes.some((el) => !box.els.includes(el) && fillable(el)) || custom.some((el) => !disabled(el) && onScreen(el))
      || scope.querySelector("input[type='file']:not(:disabled)")
      || (scope.matches(PIN_FORM) && boxes.some((el) => el.type === "checkbox" && !el.id.startsWith("keep-signed-in")))) return "the form asks for more than a code";
    if (typing(doc, boxes)) return "you're typing in the form";
    return verifyButton(scope) ? null : "there isn't exactly one Verify button";
  }

  function pressVerify(doc, box) {
    if (verifyBlocked(doc, box)) return false;
    const el = verifyButton(codeScope(box));
    (filterOver(el) || el).click();
    return true;
  }

  function pressSignIn(doc, found, saved) {
    if (signInBlocked(doc, found, saved)) return false;
    const el = signInButton(found.scope);
    (filterOver(el) || el).click();
    return true;
  }

  function pressCreateAccount(doc, found, saved, results) {
    if (createBlocked(doc, found, saved, results)) return false;
    const el = createButton(found.scope);
    (filterOver(el) || el).click();
    return true;
  }

  function pageSays(doc) {
    const alert = [...doc.querySelectorAll("[role='alert'], [data-automation-id='errorMessage'], [data-automation-id='errorBanner']")]
      .find((el) => shown(el) && el.textContent.trim());
    return alert ? alert.textContent.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  }

  return { emailStep, moreSteps, termsBox, agreementBox, agreementQuestion, asksTerms, bare: (label) => BARE.test(label), textsAnswer, noticeButton, labelOf, blocked, finalSubmit, canSubmit, pressSubmit, canContinue, pressNext, createBlocked, pressCreateAccount, signInBlocked, pressSignIn, pageSays, watchTyping, typed, asksCode, boxWords, verifyBlocked, pressVerify, onScreen, disabled, PHRASE, MAX_LABEL };
});
