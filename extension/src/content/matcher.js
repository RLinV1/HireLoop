// The field matcher: from what a form says about one field (its label, name,
// placeholder, aria and autocomplete attributes) to the profile fact it asks
// for. Pure: it reads a plain descriptor, never the DOM, so it is unit tested
// against descriptors scanned from fixture pages.
(function (root, factory) {
  const text = typeof require === "function" ? require("./text.js") : root.__jfh.text;
  const api = factory(text);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { matcher: api });
})(globalThis, function (text) {
  "use strict";

  const { norm } = text;
  const either = (...patterns) => new RegExp(patterns.map((p) => p.source).join("|"));

  // Facts that are someone else's (a reference, an emergency contact, the
  // person who referred you): never filled with the applicant's own data.
  // (norm keeps apostrophes: "manager's" stays one word.)
  const OTHER_PERSON =
    /\b(emergency|references?|referee|referr(er|ers|ing|al|als|ed)|supervisor'?s?|manager'?s?|recruiter'?s?|parent'?s?|guardian'?s?|spouse'?s?|friend'?s?|relatives?'?|family members?|members? of your family|employee'?s? name|name of (the |your |a |an )?(employee|person|contact|colleague)|who (referred|told|recommended|introduced)|employee who)\b/;
  const THEIR_DETAILS = /\b(first|last|full|employees?|person|their) names?\b|\bnames? of\b|\be ?mail\b|\bphone\b/;
  const OTHERS_SECTION = /^(?!.*\bjob\b).*(\bemergency contacts?\b|\breferences\b|\breferees?\b|\breference( (\d|one|two|three))?$)/;
  const RELATIONSHIP = /^relationship( to (you|applicant|candidate|the applicant|the candidate|reference))?$/;
  const NAME_KEYS = new Set(["full_name", "first_name", "last_name"]);
  const CONTACT_KEYS = new Set(["email", "phone", "current_company", "current_title"]);
  const BACKGROUND_KEYS = new Set([
    "current_company", "current_title", "job_start_year", "job_start_month", "school", "degree", "field_of_study", "gpa",
    "graduation", "graduation_year", "graduation_month", "school_start_year", "school_start_month",
  ]);
  const PLACES = ["country", "state", "city", "county", "location", "postal_code", "address_line1", "address_line2", "full_address"];
  const OTHER_PLACE = /\b(birth|born|licen[sc]\w*|passport|issu(ed|ing|ance)|of (issue|origin)|driver'?s?|registration state)\b/;
  const ORG = "(?:employers?|employer's|company|company's|school|school's|university|college|business|bank|hospital|degree)";
  const PLACE_WORD = "(?:address|phone|telephone|e ?mail|city|state|country|county|zip|postal|location|street)";
  const ORG_PLACE = new RegExp(`\\b${ORG} (?:\\w+ )?${PLACE_WORD}\\b|\\b${PLACE_WORD}(?: \\w+)? (?:of|for|at) (?:the |your |an? )?(?:\\w+ )?(?:${ORG}|employment)\\b`);
  const PAST = /\b(previous|former|prior|past|old) (\w+ )?(address|city|state|country|county|zip|postal|phone|e ?mail|location|residence|first name|middle name|last name|full name|name)\b/;
  const WISH = /\b(would like|wish|want) to\b|\bapplying\b|\b(desired|target|destination|sales|territory)\b|\byou cover\b|\bcovered\b|\bvisited\b/;
  const PEOPLE = /\b(mother|father|mom|dad|parent|partner|spouse|child|children|dependent|dependant|beneficiary|physician|doctor|landlord|professor|teacher|advis[eo]r|coach|attorney|witness|interviewer|preparer|hiring manager)('?s)? (\w+ )?(name|e ?mail|phone|address|city|state|country)\b|\bof your (dependents?|dependants?|spouse|partner|child(ren)?)\b/;
  const SPARE = /\b(alternat(e|ive)|secondary|backup)\b/;
  const LENGTH = /\byears?\b|\bhow (long|many)\b|\b(time|length|tenure) (at|in|with|of)\b|\bnumber of\b|\bdates?\b/;
  const LOOK_ALIKES = [
    { keys: [...PLACES, "citizenship_countries"], not: OTHER_PLACE },
    { keys: PLACES, not: WISH, short: true },
    { keys: [...PLACES, "phone", "email", "phone_country", "school", "current_company", "current_title"], not: ORG_PLACE, short: true },
    { keys: [...PLACES, "phone", "email", ...NAME_KEYS, "preferred_name", "middle_name"], not: PAST, short: true },
    { keys: [...PLACES, "phone", "email", ...NAME_KEYS, "middle_name", "gender", "school"], not: PEOPLE, short: true },
    { keys: ["phone", "email"], not: SPARE, short: true },
    { keys: ["phone"], not: /\b(provider|carrier|model|operating system|interview|screen|(last|first) (\d|\w+) digits)\b/, short: true },
    { keys: ["full_name"], not: /\bname of (?!(the |your )?(applicant|candidate)\b)|\bname on (the |your )?(\w+ )?(card|account)\b/, short: true },
    { keys: ["current_company", "current_title"], not: either(LENGTH, /\b(size|industry|web ?site|department)\b/), short: true },
    { keys: ["school"], not: either(LENGTH, /\btype\b|\bdistrict\b|\btrade\b|\bcredits?\b|\bid\b|\bexam\b|\bsports?\b|\badvis[eo]rs?\b/), short: true },
    { keys: ["degree"], not: /\bdates?\b|\bexpir|\bcountry\b|\bsecond\b/, short: true },
    { keys: ["field_of_study"], not: /^(?!.*\bmajor\b).*\bminor\b|\bsecond(ary)?\b/, short: true },
    { keys: ["graduation"], not: /\bhonou?rs\b/, short: true },
    { keys: ["veteran_status"], not: /\b(branch|rank)\b|\bdischarge date\b/, short: true },
    { keys: ["work_authorized_us"], not: /\bnumber\b/, short: true },
    { keys: ["needs_sponsorship"], not: /\bsponsor'?s? name\b/, short: true },
    { keys: ["github_url", "linkedin_url"], not: either(LENGTH, /\b(stars|connections|followers)\b/), short: true },
    { keys: ["portfolio_url"], not: /\b(saw|heard|found|favou?rite|user ?name)\b/, short: true },
    { keys: ["address_line2"], not: /\bbusiness\b|\bmeasure/, short: true },
  ];
  const OTHER_SECTION = /^((current|previous|past|most recent|your) )?(employment( history| details| information)?|(work|professional|job) (experience|history)|employers?( details| information)?|education( history| details)?|(driver'?s? )?licen[sc]e( details| information)?|passport( details| information)?)( \d+)?$/;
  const SECTION_KEYS = [...PLACES, "phone", "email"];
  const SHORT = 80;
  const looksAlike = (key, label) => LOOK_ALIKES.some((one) => one.keys.includes(key) && (!one.short || label.length <= SHORT) && one.not.test(label));
  const PLACE_WISH = /\b(location|city|office) preferences?\b|\bpreferred( work| office| job)? (location|city)s?\b|\bany other (location|city)\b/;
  const NEVER_TOUCH =
    /\b(captcha|recaptcha|hcaptcha|turnstile|password|passcode|security code|verification code|one time code|otp|coupon|promo)\b/;
  const SEARCH = /\bsearch\b/;
  // A bot trap ("honeypot"): a box people never see that only a bot fills.
  // Workday's Create Account has one labelled "Enter website. This input is
  // for robots only, do not enter if you're human." (automation id
  // beecatcher); the helper filled it with the portfolio link on a live
  // eBay posting (2026-12-11), which can get an account flagged.
  const BOT_TRAP =
    /\b(for (robots|bots)( only)?|(robots|bots) only|if you'?re (a )?human|if you are (a )?human|humans? (should|must) (not|leave)|leave (this )?(field |box )?(blank|empty)|do not (fill|enter|type)( (this|anything|in))?|honey ?pot|bee ?catcher|bot ?(trap|deterrent))\b/;

  // The date a form is filled in: the date beside a signature, "Today's date".
  const TODAY = /^(today'?s )?date( signed| of signature)?( mm.*)?$|\btoday'?s date\b|\bdate signed\b|\bsignature date\b|\bdate of signature\b/;
  const SIGNED_FORM = /\bself ?identification of disability\b|\bcc ?305\b|\bsignature\b/;
  const DATE_BOX = /^\s*(mm|dd|yyyy)\s*[/.-]\s*(mm|dd|yyyy)\b/i;
  const DATE_PART = /^(month|day|year|mm|dd|yy|yyyy)$/;

  // Greenhouse's education block asks "End date month" and "End date year"
  // as two lists; the same words under Employment are a past job's.
  const END_PART = /^(start|end|graduation|completion) (date )?(month|year)$/;
  const EDUCATION = /\b(education|school|university|college|degree)\b/;
  const EMPLOYMENT = /\b(employment|employer|(work|job|professional) (experience|history))\b|^experience\b/;
  const LIST_KINDS = ["select", "combobox", "listbox"];

  // autocomplete tokens (HTML spec) that name a fact outright.
  const AUTOCOMPLETE = {
    "given-name": "first_name",
    "additional-name": "middle_name",
    "family-name": "last_name",
    name: "full_name",
    email: "email",
    tel: "phone",
    "tel-national": "phone",
    "tel-country-code": "phone_country",
    "street-address": "address_line1",
    "address-line1": "address_line1",
    "address-level2": "city",
    "address-level1": "state",
    "postal-code": "postal_code",
    organization: "current_company",
    "organization-title": "current_title",
    url: "portfolio_url",
  };

  // Ordered: the first rule whose pattern matches wins, so specific rules come
  // before general ones. `not` vetoes a rule; `kinds` limits it to field
  // kinds; `strict` rules skip long questions (see questiony).
  const TEXTUAL = ["text", "email", "tel", "url", "number", "textarea", "combobox", "editable", "select", "listbox"];
  const CHOICE = ["select", "radio", "checkboxes", "buttons", "combobox", "listbox", "checkbox", "text"];
  const DATE = ["text", "number", "textarea", "date", "month", "select", "combobox", "listbox"];
  const ANSWER_BOX = [...CHOICE, "textarea"];
  const ELSEWHERE = /\b(canada|canadian|ontario|quebec|uk|u k|united kingdom|england|scotland|britain|british|europe|european|eu|e u|eea|schengen|ireland|france|germany|spain|italy|portugal|netherlands|belgium|switzerland|austria|sweden|norway|denmark|finland|poland|romania|czech|czechia|slovakia|slovak|hungary|greece|turkey|israel|australia|new zealand|india|pakistan|bangladesh|sri lanka|singapore|malaysia|indonesia|philippines|vietnam|thailand|japan|korea|china|hong kong|taiwan|ukraine|estonia|latvia|lithuania|bulgaria|serbia|croatia|slovenia|luxembourg|malta|cyprus|iceland|morocco|tunisia|ghana|armenia|kazakhstan|uruguay|panama|guatemala|ecuador|nepal|uae|u a e|emirates|dubai|saudi|qatar|egypt|nigeria|kenya|south africa|mexico|brazil|argentina|chile|colombia|costa rica|peru)\b/;
  const PLACES_ELSEWHERE = /\b(london|toronto|vancouver|montreal|berlin|munich|paris|amsterdam|dublin|madrid|barcelona|zurich|stockholm|warsaw|tel aviv|bangalore|bengaluru|hyderabad|mumbai|pune|delhi|tokyo|seoul|beijing|shanghai|shenzhen|sydney|melbourne|sao paulo|mexico city|emea|apac|latam|international(ly)?|overseas|abroad)\b/;
  const AUTHORIZED = /\b(authori[sz]ed|eligible|entitled|permitted) to (legally |lawfully )?work\b|\b(legally|lawfully) (able to )?work\b|\bable to (legally |lawfully )?work in (the )?(us|u s|usa|united states|country)\b|\b(authori[sz]ed|eligible) for work\b|\bwork authori[sz]ation\b|\bright to work\b|\bwork permit\b/;
  const ANY_EMPLOYER = /\bpermanently (legally |lawfully )?authori[sz]ed to (legally |lawfully )?work\b|\b(authori[sz]ed|eligible|entitled|permitted|able|right) to (legally |lawfully )?work\b[^?]*\b(for any (\w+ ){0,2}employers?|without (any )?restrictions?)\b|\bunrestricted (right|authori[sz]ation|eligibility) to work\b|\bunrestricted work authori[sz]ation\b/;
  const NEEDS_PERMIT = /\b(do|will|would) you\b[^?.]*\b(require|need) authori[sz]ation to (legally |lawfully )?work\b/;
  const TWO_QUESTIONS = /\b(authori[sz]ed|eligible|entitled|right|permitted) to work\b[^?]*\?.*\bsponsor/;
  const NO_SPONSOR_NOTICE = /\b(authori[sz]ed|eligible|entitled|right|permitted) to (legally |lawfully )?work\b[^?]*\? (?!(do|does|will|would|are|is|have|can|could|if)\b)[^?]*\b(no|not|unable|cannot)\b[^?]*\bsponsor[^?]*$/;
  const EXAMPLES = /\bthis includes but is not limited to\b.*$/;
  const OTHER_CHOICE = /^if (you )?(have )?(select(ed)?|chose|choose|chosen|pick(ed)?|answer(ed)?) other\b/;
  const ABOUT_JOB = /\b(reasons?|why|leav(e|ing)|left|duties|responsibilities|contact|supervisor|manager|salary)\b/;
  const SCREENER_KINDS = ["select", "radio", "buttons", "combobox", "listbox"];
  const SCREENER_NOT = /\b(never|not|neither|nor|cannot|you or|friends?|acquaintances?)\b|n['’]t\b/;
  const RELATIVE = /\b(relatives?|family members?|members? of your family|family relationship)\b|\brelated (by \w+( or \w+)? )?to (or in an?( \w+){0,3} relationship with )?(a|an|any|anyone|someone)\b/;
  const WIDER_SCREENERS = [
    { key: "outside_work", asks: /^do you or your (spouse|partner)\b.*\b(role on a board|business interest)\b.*\bcompet/ },
    { key: "relative_public_official", asks: /\bclose personal relationship\b.*\b(government|public) officials?\b/ },
    { key: "prior_government_work", asks: /^are you (currently )?an? (current )?(government|public) official\b/ },
    { key: "referred_at", asks: /^(to the best of your knowledge )?are you a referral of\b/ },
  ];
  const SCREENERS = [
    { key: "relative_public_official", all: [RELATIVE, /\b(public|government|elected|political) (officials?|office|figure)\b|\bpolitically exposed\b/] },
    { key: "relatives_at", all: [RELATIVE, /\b(works?|working|employed|employees?)\b/], not: /\b(government|officials?|politic\w*|military|names?|competitors?|clients?|vendors?|suppliers?|auditors?|refer\w*|ever|former\w*|previously|past)\b/ },
    { key: "involuntary_discharge", all: [/\binvoluntarily (discharged|terminated|separated|dismissed)\b|\b(been|were you)( ever)? (fired|discharged|dismissed|terminated)\b|\b(asked|forced) to resign\b|\bresign(ed)? in lieu\b/], not: /\b(military|armed forces|honou?rabl\w*|contracts?|relatives?)\b/ },
    { key: "outside_work", all: [/\b(do|will|would|are) you\b/, /\b(intend|intending|plan|planning|continue|hold|engage|engaged|keep|maintain)\b/, /\boutside (entity|employment|business\w*|positions?|activit\w+|jobs?|work|interests?|affiliations?)\b|\b(other|secondary|second|additional) (employment|jobs?|business\w*)\b|\bboard of (directors|a|an|any)\b/], not: /\b(offers?|relocat\w*|appl(y|ied)|interviews?|consider\w*|ever|previous\w*|sponsor\w*|visa|hours|licen[sc]es?|certif\w*)\b/ },
    { key: "prior_government_work", all: [/\b(have|were|are|did) you\b/, /\b(employed by|work(ed)? (for|at)|employee of|served as|held)\b.*\b(government(al)?|public (official|office)|elected)\b|\b(current or )?former( \w+){0,2} government employee\b/], not: /\b(military|contractors?|contracts?|state owned|publicly funded|currently|clearance|competitors?|vendors?)\b/ },
    { key: "non_compete", all: [/\b(are|have|do) you\b/, /\bnon ?(compet\w+|solicit\w*)\b|\brestrictive covenants?\b|\b(contracts?|agreements?)\b.*\b(restrict\w*|limit\w*|affect\w*|prevent\w*|prohibit\w*|interfere\w*)\b/], not: /\b(willing|agree to|able to sign|visa|sponsor\w*|authori[sz]\w*|union|collective|lease|notice|bonus|repay\w*)\b/ },
    { key: "criminal_record", all: [/\b(have|were|are|do) you\b/, /\bconvict(ed|ions?)\b|\b(pled|pleaded|plead) (guilty|no contest)\b|\bfound guilty\b|\bcriminal record\b|\b(committed|engaged in) (\w+ ){0,3}(fraud|tax evasion|embezzlement)\b/], not: /\b(arrest\w*|charged|charges|pending|accused|indict\w*|investigat\w*|relatives?|consent|background check|experience|report\w*|required)\b/ },
    { key: "referred_at", all: [/^(were|have|are|did) (you|an?)\b/, /\b(you (been )?(personally )?referred( to \w+( \w+){0,4})? by|refer(red)? you)\b/, /\bemployee\b/], not: /\b(names?|agency|recruiters?)\b/ },
    { key: "pending_offers", all: [/\b(do|have|are) you\b/, /\b(pending|outstanding|competing|other|existing) (job |employment )?offers?\b/] },
    { key: "role_tech_stack", all: [/^do you have\b/, /\bexperience\b/, /\b(tech(nology|nical)? stacks?|languages?)\b.*\b(for|in|of) (this|the) (role|position|job)\b/], not: /\b(years?|months?|spoken|speak\w*|fluen\w*|proficien\w*|foreign|english|spanish)\b/ },
    { key: "enterprise_software", all: [/^(have you|do you have)\b/, /\b(work\w*|experience)\b/, /\benterprise software (environments?|compan(y|ies)|organi[sz]ations?|settings?)\b/], not: /\b(years?|months?|sell\w*|sales|sold)\b/ },
  ];

  function screenerOf(d) {
    const label = String(d.label || d.aria || "");
    if (!SCREENER_KINDS.includes(d.kind) || !label.includes("?") || FOLLOW_UP.test(norm(label))) return null;
    const asked = norm(questionOf(label));
    if (SCREENER_NOT.test(asked)) return null;
    const rule = SCREENERS.find((s) => s.all.every((re) => re.test(asked)) && !(s.not && s.not.test(asked)));
    return rule ? rule.key : null;
  }

  function widerScreenerOf(d) {
    const label = String(d.label || d.aria || "");
    if (!SCREENER_KINDS.includes(d.kind) || !label.includes("?")) return null;
    const asked = norm(label.split("?")[0]);
    const rule = WIDER_SCREENERS.find((s) => s.asks.test(asked));
    return rule ? rule.key : null;
  }

  const YES_NO_KEYS = new Set([
    "located_in_us", "work_authorized_us", "needs_sponsorship", "us_work_unsponsored", "us_citizen", "us_citizen_or_resident", "us_person",
    "willing_to_relocate", "near_or_relocate", "onsite_ok", "age_18_or_over", "age_16_or_over", "is_student",
    "weekends_ok", "weeknights_ok", "overtime_ok", "contact_current_employer",
  ]);
  const CONTACT_EMPLOYER = /^(may|can|could) we contact your (current|present) employer\b/;
  const WITH_REASON = /\bif (yes|no|not|so)\b|\b(why|explain)\b/;
  const canWork = (when) => new RegExp(`^((are|would|will) you( be)?( \\w+)? (available|able|willing) to|can you) work( on| during| some)? ${when}\\b`);
  const MORE_THAN_ONE = /\b(and|or) (?!when\b|if\b|as\b)\w+|\bif (yes|no|not|so)\b|\b(why|explain)\b/;
  const US_WORK = new Set(["work_authorized_us", "needs_sponsorship"]);
  const TURNED_ROUND = /\b(non|not|neither|nor|unable|unwilling|cannot)\b|n['’]t\b/i;
  const PERMIT_DETAIL = /\bwork authori[sz]ation (type|expir\w*)\b|\bauthori[sz]ation\b.*\b(tied|temporary|expires?)\b|\bauthori[sz]ed\b.*\b(limited|temporar\w*)\b|\b(opt|cpt|h ?1b|tn|daca|permanent) (work )?authori[sz]ation\b/;
  const YES_NO_QUESTION = /^(do|does|will|would|are|is|have|has|can|could|did)\b/;
  const FOLLOW_UP = /^if (you (answered|selected|require|need|are|were|have)|yes|so|no|other|not(?! (local|already|currently|living|located|based)\b)|applicable|your)\b/;
  const STATUS_FOLLOW_UP = /^if (yes|so|applicable)\b.*\b(visa|immigration|citizenship|work authori[sz]ation|residency) status\b/;
  const SOURCE_DETAIL = /^(please )?(source |provide |give |add |more |additional )*details?$|^(please )?specify( (source|other))?$/;
  const ASKS_DATE = /\b(when|what year|which year|date|month|how soon|available from)\b/;
  const TOPIC = /\b(experience|marketing|campaigns?|describe|support|why|tell us)\b/;
  // Self-identification answers are options, never words: a text box such as
  // Workday's "Employee ID (if applicable)" (id selfIdentifiedDisabilityData--employeeId)
  // must not read as the disability question (2026-12-11).
  const EEO = ["select", "radio", "checkboxes", "buttons", "combobox", "listbox", "checkbox"];
  const RULES = [
    { key: "resume", any: /\b(resume|résumé|cv|curriculum vitae)\b/, not: /\bcover\b/, kinds: ["file"] },
    { key: "cover_letter_file", any: /\bcover letter\b/, kinds: ["file"] },
    { key: "cover_letter", any: /\bcover letter\b/, kinds: ["textarea", "editable"] },

    { key: "email", any: /\b(confirm|re ?enter|repeat|verify)\b.*\be ?mail\b|\be ?mail\b.*\b(again|confirm(ation)?)\b/, kinds: TEXTUAL },
    { key: "email", any: /\be ?mail( address)?\b/, not: either(/\b(opt|subscribe|newsletter|notif|updates|alerts?|communications?|been issued)\b/, TOPIC), kinds: TEXTUAL },
    { key: "phone_country", any: /\b(country (phone )?code|phone (number )?country|dial(ing)? code|country calling)\b/ },
    { key: "phone_type", any: /\b(phone (device )?type|type of phone)\b/ },
    { key: "phone", any: /\b(phone|mobile|cell( ?phone)?|telephone|tel)\b/, not: either(/\bextension\b|\bext\b/, TOPIC), kinds: ["text", "tel", "number", "textarea"] },

    { key: "preferred_name", any: /\b(preferred|nick ?name|known as|chosen)\b.*\bname\b|\bnick ?name\b/, not: /\b(last|family) name\b|\bsurname\b/ },
    { key: "first_name", any: /\b(first|given|fore) ?name\b|\bfname\b|\bfirstname\b/, kinds: TEXTUAL },
    { key: "middle_name", any: /\bmiddle (name|initial)\b/, kinds: TEXTUAL },
    { key: "last_name", any: /\b(last|family|sur) ?name\b|\bsurname\b|\blname\b|\blastname\b/, not: /\b(former|maiden|previous|other)\b/, kinds: TEXTUAL },
    {
      key: "full_name",
      any: /^(your |full |legal |candidate |applicant |full legal )?name$|\bfull (legal )?name\b|\b(candidate|applicant) name\b|^name\b(?!.*\b(company|school|employer|university|college|organi[sz]ation|file|user)\b)/,
      not: /\b(company|school|employer|university|college|organi[sz]ation|file|user ?name|business|account|project|team|job)\b|\bpron(ou|u)nc/,
      kinds: TEXTUAL,
    },

    { key: "linkedin_url", any: /\blinked ?in\b/, kinds: TEXTUAL },
    { key: "github_url", any: /\bgit ?hub\b/, kinds: TEXTUAL },
    { key: "x_url", any: /\btwitter\b|\bx (profile|handle|url|account)\b/, kinds: TEXTUAL },
    // "Other website" beside "Portfolio" (Lever) is the other link, not the portfolio again.
    { key: "other_url", any: /\bother (web ?site|url|link|profile)\b/, kinds: TEXTUAL },
    { key: "portfolio_url", any: /\b(portfolio|personal (web ?site|site|url|page)|web ?site|blog|home ?page)\b/, not: /\b(company|employer|our (web ?site|page|blog))\b/, kinds: TEXTUAL },

    { key: "full_address", any: /\baddress\b.*\bcity\b.*\b(zip|postal)\b/, kinds: ["text", "textarea"] },
    { key: "full_address", any: /^(current |permanent |home |mailing |full |physical |residential )address$/, kinds: ["textarea"] },
    { key: "full_address", any: /^(please (provide|enter|list) )?(your )?(full|complete) ((home|mailing|residential|current) )?address$/, kinds: ["text", "textarea"] },
    { key: "address_line2", any: /\baddress (line )?2\b|\b(apt|apartment|suite|unit)\b/ },
    { key: "address_line1", any: /\b(street|address (line )?1|mailing address|home address|street address)\b|^address$|\baddress line\b/, not: /\be ?mail\b|\bip\b|\bweb\b|\bline [3-9]\b/, kinds: TEXTUAL },
    { key: "postal_code", any: /\b(zip|postal|post ?code|zip ?code|postcode)\b/ },
    // "Are you currently located in the US?" (Greenhouse, Discord 2026-12-13): a yes or no, not a place.
    { key: "located_in_us", any: /\b(located|living|based|resid(e|ing)|live)\b.*\bin the (us|u s|usa|u s a|united states)\b|^are you (currently|presently) in the (us|u s|usa|united states)\b/, not: /\brelocat|\bwilling\b|\bsponsor|\bvisa\b|\bauthori[sz]|\bemployment based\b|\beligib/, kinds: CHOICE },
    { key: "location", any: /^where (do|are) you (currently |presently )?(live|living|located|based|resid(e|ing))\b/ },
    // "What city and state do you currently reside in?" (Greenhouse custom question): a long question the strict rule below skips.
    {
      key: "location",
      any: /^(in )?(what|which) (city|town|city (and|&|or) state|city state|location) (do|are) you (currently |presently )?(live|living|located|based|resid(e|ing))\b|^what is your current (city|location|city (and|&) state)\b/,
      not: /\b(relocat|prefer|commut|willing|plan|office|country)/,
      kinds: TEXTUAL,
    },
    {
      key: "work_location",
      any: either(
        /^(from )?(where|(what|which) (city|town|location|city state|city (and|&|or) state)) (will|would) you( be)?( primarily| physically)? work(ing)?( remotely)?( from)?\b/,
        /^(from )?(where|(what|which) (city|town|location|city state|city (and|&|or) state)) (do|are) you( currently)? (plan(ning)?|intend(ing)?|expect(ing)?) (on |to )(be )?(primarily |physically )?work(ing)?( remotely)?( from)?\b/,
        /^(please )?(list|enter|provide|share|indicate|tell us) (the |your )?(city|location|city state|city (and|&|or) state) (that |where |from which )?you (will|plan to|intend to|expect to) (be )?work(ing)?\b/,
        /^(your )?(intended|planned|expected) work(ing)? location\b/,
      ),
      not: /\b(offices?|prefer\w*|relocat\w*|willing|authori[sz]\w*|sponsor\w*|visa|commut\w*|after)\b/,
      kinds: TEXTUAL,
    },
    { key: "country", strict: true, any: /\bcountry\b/, not: /\bcitizen|\bnational|\bcity\b|\bprefer|\balternative\b/ },
    { key: "state", any: /\b(what|which) (u ?s |united states )?state\b.*\b(residence|reside|live|living|located|based)\b/, kinds: TEXTUAL },
    { key: "state", strict: true, any: /\b(state|province|region)\b/, not: /\b(united states|statement|city|hometown)\b|\b(please|you|to) state\b/ },
    { key: "county", strict: true, any: /\bcounty\b/, not: /\b(court|criminal|convict\w*|employees?|government|sheriff|city)\b/, kinds: TEXTUAL },
    {
      key: "location",
      strict: true,
      any: /\blocation\b|\bwhere (are you|do you)( currently)? (located|live|based|reside)\b|\bcurrent (city|location|residence)\b|\bcity (and|&) state\b|\bcity state\b|\bbased in\b/,
      not: /\b(prefer|preferred|desired|willing|relocat|office|applying|commut\w*|work location|job location|school|university|college)\b/,
    },
    { key: "city", strict: true, any: /\bcity\b|\btown\b/, not: /\b(state|country|prefer|preferred|desired|applying|work|office)\b/, kinds: TEXTUAL },

    { key: "us_work_unsponsored", any: NO_SPONSOR_NOTICE, not: either(ELSEWHERE, PLACES_ELSEWHERE), kinds: ANSWER_BOX },
    {
      key: "us_work_unsponsored",
      any: /\b(without|no|not|never)\b[^?]*\bsponsor/,
      not: either(ELSEWHERE, TWO_QUESTIONS, /^(?!.*\b(authori[sz]ed|authori[sz]ation|eligible|able|legally|lawfully|right|entitled|permitted|work)\b.*\b(without|no|not|never)\b.*\bsponsor)/),
      kinds: ANSWER_BOX,
    },
    { key: "us_work_unsponsored", any: ANY_EMPLOYER, not: either(ELSEWHERE, PLACES_ELSEWHERE, /\bsponsor/), kinds: ANSWER_BOX },
    { key: "work_authorized_us", any: AUTHORIZED, not: either(ELSEWHERE, PLACES_ELSEWHERE, NEEDS_PERMIT, /\bsponsor|\bstatus\b|\bas an? (u ?s |united states )?citizen|\b(require|need)\b[^?]*\bwork (authori[sz]ation|permit)/), kinds: ANSWER_BOX },
    { key: "needs_sponsorship", any: either(NEEDS_PERMIT, /\bsponsor(ship)?\b|^(do|will|would) you\b.*\b(require|need)( an?)? work (authori[sz]ation|permit)\b|\b(require|need)\b.*\bvisa\b|\bvisa\b.*\b(require|need)\b/), not: either(ELSEWHERE, TWO_QUESTIONS, /\bclearance\b|\bsubject to\b|\b(additional|other|any) (notes|comments|details|information)\b|\bwithout\b[^?]*\bsponsor|\b(will|do) not (need|require)\b/), kinds: ANSWER_BOX },
    { key: "us_citizen", any: /\bonly u ?s citizens are eligible\b.*\bmeet the citizenship requirement\b/, kinds: CHOICE },
    { key: "us_person", any: /\b(u ?s|united states) person\b|\bcitizens?\b.*\b(refugee|asylee|asylum)\b/, not: ELSEWHERE, kinds: CHOICE },
    { key: "us_citizen_or_resident", any: /\bcitizens?\b.*\b(permanent resident|green card|lawful resident)|\b(permanent resident|green card)\b.*\bcitizen/, not: either(ELSEWHERE, /\bstatus\b|\bvisa\b/), kinds: CHOICE },
    { key: "us_citizen", any: /\b(u ?s|united states) citizen(ship)?\b|\bcitizen of the (u ?s|united states)\b/, not: either(ELSEWHERE, /\bstatus\b|\bvisa\b|\bdual\b|\bother than\b|\banother\b/), kinds: CHOICE },
    { key: "work_authorization_status", any: /\b(citizenship|visa|immigration|work authori[sz]ation|residency) status\b|\bcitizenship\b/, not: /\bcountr(y|ies)\b/, kinds: ["select", "radio", "combobox", "listbox", "buttons"] },
    { key: "citizenship_countries", any: /\bcountr(y|ies) of citizenship\b|\bcitizen of which\b|\bnationality\b/ },
    { key: "security_clearance", any: /\bclearance\b/, not: /\b(willing|able|eligible|eligibility|obtain|ever|granted|previously)\b/, kinds: CHOICE },
    { key: "near_or_relocate", any: /\b(located|living|live|reside|based|local|commut\w*)\b.*\b(or|willing|open)\b.*\brelocat/, kinds: ANSWER_BOX },
    { key: "near_or_relocate", any: /^(can|will|would|are|do) you\b.*\b(can|able to|reliably) commute to\b|^can you commute to\b/, not: either(ELSEWHERE, PLACES_ELSEWHERE, /\bcurrently\b|\bwilling\b|\boffice\b/), kinds: ANSWER_BOX },
    { key: "willing_to_relocate", any: /\brelocat/, not: either(ELSEWHERE, PLACES_ELSEWHERE, /\b(require|need|assistance|support|package|reimburs\w*)\b/), kinds: ANSWER_BOX },
    {
      key: "onsite_ok",
      any: /\b(on ?site|in (the |our )?office|in person|hybrid|commut)|\bwork (from|at|out of) (the|our|your|a)( [a-z]+){0,3} office/,
      not: either(ELSEWHERE, PLACES_ELSEWHERE, /\b(are|do) you (currently )?(live|living|local|located|based|reside|residing)\b|\bcommut\w+ distance\b|\btravel|\bever\b|\bemployed by\b|\bas an accommodation\b|\bcurrent job\b|\bworked\b|\blocation requirement|\btransportation\b|\bhow (long|far)\b|\bcurrently\b[^?]*\bcommut|\byears of age\b|\bminimum age\b/),
      kinds: ANSWER_BOX,
    },
    { key: "weekends_ok", any: canWork("weekends?"), not: MORE_THAN_ONE, kinds: CHOICE },
    { key: "weeknights_ok", any: canWork("(weeknights?|week nights?|weekday (evening|night)s?)"), not: MORE_THAN_ONE, kinds: CHOICE },
    { key: "overtime_ok", any: canWork("over ?time"), not: MORE_THAN_ONE, kinds: CHOICE },
    { key: "age_18_or_over", any: /\bat least 18\b[^?]*\bor if you are under 18\b[^?]*\b(working papers|work(ing)? permit)\b/, kinds: CHOICE },
    { key: "age_18_or_over", any: /\b(18|eighteen)\b(?! (months?|weeks?|days?|hours?|minutes?)\b)( years)?( of age)?( or older| or over)?\b|\bat least 18\b|\bover 18\b|\blegal age\b/, not: /\b(under|younger|below|less than|experience|credits?)\b|\b18\W*(or more |plus )?(months?|weeks?|days?|hours?)\b/, kinds: CHOICE },
    {
      key: "age_16_or_over",
      any: /\b(14|15|16|fourteen|fifteen|sixteen)( years)?( of age| old)? (or|and) (older|over|above)\b|\b(at least|over)( the age of)? (14|15|16|fourteen|fifteen|sixteen)( years (of age|old))? ?\??$|\bat least (14|15|16|fourteen|fifteen|sixteen) years (of age|old)\b/,
      not: /\b(under|younger|below|less than|experience|credits?|hours?|months?|weeks?)\b/,
      kinds: CHOICE,
    },
    { key: "pronouns", any: /\bpronoun/, kinds: ["select", "radio", "checkboxes", "buttons", "combobox", "listbox", "text"] },
    { key: "transgender", any: /\btransgender\b|\btrans\b/, not: /\b(lesbian|gay|bisexual|queer|lgbt\w*)\b/, kinds: EEO },
    { key: "sexual_orientation", any: /\bsexual orientation\b|\borientation\b/, not: /\b(training|orientations|attend\w*|schedules?|onboarding|new hires?)\b/, kinds: EEO },
    { key: "gender", any: /\bgender\b|\bsex\b/, not: /\btransgender\b|\borientation\b/, kinds: EEO },
    { key: "hispanic_latino", any: /\bhispanic\b|\blatin[oax]\b/, not: /\brace\b/, kinds: EEO },
    { key: "race", any: /\brace\b|\bethnicit(y|ies)\b|\bracial\b|\bethnic (group|background|origin|category|identity)\b/, kinds: EEO },
    { key: "veteran_status", any: /\bveteran\b|\bmilitary\b|\barmed forces\b|\bprotected vet/, not: /\bcivilian\b|\bspouse\b|\bgovernment employee\b|^(?!.*\bveteran\b).*\bgovernment\b/, kinds: EEO },
    { key: "accommodation_details", any: /\baccommodation\b.*\b(type|enter|write|put|indicate) (n a|none)\b/, kinds: TEXTUAL },
    { key: "needs_accommodation", any: /\b(request|requesting|need|require|requiring)( for)?( an?| any)?( (reasonable|special|workplace|disability|religious|medical|ada|or))* accommodations?\b/, not: /\b(perform|essential|functions?|with or without|contact|describe|list|details)\b/, kinds: ["select", "radio", "buttons", "combobox", "listbox"] },
    { key: "disability_status", any: /\bdisabilit(y|ies)\b|\bdisabled\b/, kinds: EEO },

    { key: "current_company", strict: true, any: /\b(current|present|most recent|latest) (company|employer|organi[sz]ation)\b|^(company|employer|organi[sz]ation)( name)?$|^org$/, not: ABOUT_JOB, kinds: TEXTUAL },
    { key: "current_company", any: /^where (do|did|have) you (currently |most recently |last )work(ed)?\b\W*$/, kinds: TEXTUAL },
    { key: "current_title", strict: true, any: /\b(current|present|most recent|latest) (job )?(title|role|position)\b|^(job )?title$|^job function$|^position( title)?$|\bheadline\b/, not: ABOUT_JOB, kinds: TEXTUAL },
    // A long question naming the school ("Which university are you currently attending or did you last attend?", Lever, Palantir 2026-12-13).
    { key: "school", any: /\b(which|what) (university|college|school)\b.*\battend/, not: /\bmasters?\b|\bph ?d\b|\bhigh ?school\b/, kinds: ["select", "combobox", "listbox", "text"] },
    { key: "school", strict: true, any: /\b(school|university|college|institution)( name)?\b/, not: /\b(major|minor)\b|\bhigh ?school\b|\bsecondary school\b|\bgraduate school\b|\bgpa\b|\bgrade point\b|\bdegree\b.*\bgraduat|\bcity\b|\bmasters?\b|\bph ?d\b|^(are|is|do|does|did|currently) /, kinds: TEXTUAL },
    { key: "is_student", any: /^(are you )?currently in (school|college|university) ?\??$|^are you (currently |presently )?(attending|enrolled in) (school|college|university) ?\??$|^are you (currently |presently )?(a |an )?((full time|active|registered|enrolled|college|university|current) )*student(?! (at|in|of) (?!an? (accredited )?(college|university)\b))\b|^are you (currently |presently )?(enrolled|attending)( as a student)? (in|at) (an? )?(accredited )?(college|university|degree program)\b/, not: /\b(ph ?d|doctora\w*|masters?|mba|graduate|law|major\w*|related|in (the )?(uk|canada)|during|at the time)\b/, kinds: CHOICE },
    { key: "degree_completed", any: /\b(degree|education)\b.*\b(completed|earned|attained|achieved|obtained)\b|\b(completed|earned|attained|achieved|obtained)\b.*\b(degree|level of education)\b/, not: /\b(final|overall) (grade|mark|score)\b|\bpursuing\b|\bin progress or\b.*\bhighest\b/, kinds: ["select", "radio", "combobox", "listbox", "buttons", "text"] },
    { key: "degree", any: /\bdegree\b|\blevel of education\b|\beducation level\b|\bhighest (level of |degree of )?education\b/, not: /^(?!.*\bhighest degree of education\b).*\bdegree of\b|\bother degree|\bgraduat|\bgrades?\b|\bclass\b|\b(award|conferred|awarded)\b|\b(completion|grad) (date|year)\b/ },
    { key: "field_of_study", strict: true, any: /\b(major|field of study|discipline|area of study|concentration|course of study|program of study|degree program)\b|^program$/, not: /\bdegree\b.*\bgraduat|\bgpa\b|\bgrade point\b/ },
    { key: "gpa", any: /\bgpa\b|\bgrade point\b/, not: /^(?!.*\bundergrad).*\b(graduate|doctorate|doctoral|ph ?d|master'?s?)\b|\bhigh ?school\b|\b(major|minor)\b|\b(5|10|20|100)( 0)?( point)? scale\b/, kinds: TEXTUAL },
    // "Year of High School Graduation" (Lever, Palantir 2026-12-13) isn't the degree's.
    { key: "graduation", any: /\bgraduat|\b(expected )?(completion|grad) (date|year)\b|\bclass of\b|\b(finish(ing)?|complet(e|ing))\b.*\b(studies|degree|university|college)\b/, not: /\bplans\b|^(school|university|college)\b.*\bdegree\b|^what school\b|\bhigh ?school\b|\bsecondary school\b|\bged\b|\bgpa\b|\binternship completion\b|\bgraduate (visa|degree|program|student|school|level|stud|course)|^(are|is|do|does|did|will|have|has) /, kinds: DATE },
    {
      key: "earliest_start",
      any: /\b(start date|available (to )?start|earliest (start|available|availability)|when (can|could|are|would|will) you\b.*\b(start|begin|join)|how soon (can|could) you (start|begin|join)|availability date|available from|date available|when is the earliest (that )?you\b.*\b(start|begin|join)|what date (are|can|could|would|will) you\b.*\b(start|begin|join)|^(start|begin) work date|date (on which |when |that )?you (can|could|would be able to|are able to|are available to) (start|begin))\b/,
      not: /^(are|is|do|does|will|can|could|have) |\bemployment start\b|\binterview|\bcall\b|\bsalary\b|\bcompensation\b/,
      kinds: DATE,
    },
    { key: "expected_pay", any: /\b(salary|compensation|pay|hourly rate|wage|rate) (expectation|requirement|range|desired)s?\b|\b(desired|expected) (salary|pay|compensation|hourly rate|rate)\b|\bhourly (rate|pay|wage|salary|compensation)\b|\b(rate|pay|compensation) per hour\b/, not: /\b(current|present|previous|last|earned|prior)\b/ },
    // "Language Skill(s) (Check all that apply)" (Lever, Palantir 2026-12-13); never programming languages.
    { key: "languages", any: /\blanguages?\b.*\b(speak|fluent|proficien)|\b(speak|fluent)\b.*\blanguages?\b|\blanguage skills?\b|^languages?( spoken)?$/, not: /\b(programming|coding|computer|software|scripting|query|additional|other than|outside|besides|native)\b/ },
    { key: "how_heard", any: /\bhow (did )?you (hear|heard|find|found|learn|learned)\b|\bhear(d)? about\b|^((application|candidate|referral|job) )?source$|\bsource of (application|referral|hire)\b|\breferred\b/, not: /\b(at|which|what) an? ?event\b|\bwhat (organi[sz]ation|event)\b/ },
  ];

  // A field with one of these words in its label is a consent or
  // attestation: the applicant ticks it themselves.
  const CONSENT = /\b(agree|consent|acknowledge|certify|attest|accept|terms|privacy|policy|confirm that|i understand|declare)\b/;
  const QUESTION_WORDS = /\?|\b(why|describe|tell us|explain|what|how|share|please provide|briefly|example|anything else|additional information)\b/;

  /** Everything the form says about a field, split by how much we trust it. */
  function hay(d) {
    const primary = norm([d.label, d.aria].filter(Boolean).join(" ").replace(/\(\s*required\s*\)/gi, " "));
    const secondary = norm([d.name, d.id, d.automation, d.placeholder].filter(Boolean).join(" "));
    return { primary, secondary, all: `${primary} ${secondary}`.trim() };
  }

  function allowed(rule, d) {
    return !rule.kinds || rule.kinds.includes(d.kind);
  }

  // A long question ("What is your notice period at your current
  // employer?") mentions nouns that name facts without asking for them; the
  // `strict` rules don't read such a label.
  function questiony(primary) {
    // "Please list your active license number(s) and state(s)." asks for
    // words, not the applicant's state (persona run, 2026-12-10).
    return (primary.includes("?") && primary.length > 40) || /^(please )?(list|describe|explain|provide|tell us|share)\b/.test(primary);
  }

  function questionOf(label) {
    const sentences = label.split(/(?<=[a-z]{3}[.!]|\?)\s+/);
    return (sentences.find((s) => s.includes("?")) || label)
      .replace(/\bif (you('re| are| do)? )?not\b|\bdid not\b|\bwhether or not\b|\bnot limited to\b/gi, "");
  }

  function fitsFact(rule, d, asked) {
    if (!YES_NO_KEYS.has(rule.key)) return true;
    const question = questionOf(String(d.label || ""));
    const said = rule.key === "us_work_unsponsored" ? question.replace(/\b(will|do) not (need|require)\b/i, "") : question;
    if ((question.includes("?") || question.length <= 120) && TURNED_ROUND.test(said)) return false;
    if (!US_WORK.has(rule.key)) return true;
    if (PERMIT_DETAIL.test(asked)) return false;
    const place = question !== question.toUpperCase() && /\bwork(?:ing)?\b[^?]*?\bin (?:the )?([A-Z][\w.]+(?: [A-Z]\w+)?)/.exec(question);
    return !place || /^(U\.?S\b|USA|United States|America)/.test(place[1]);
  }

  function fitsBox(rule, d, asked) {
    if (d.kind !== "text" && d.kind !== "textarea") return true;
    if (/^degree/.test(rule.key) && (YES_NO_QUESTION.test(asked) || ASKS_DATE.test(asked))) return false;
    if (YES_NO_KEYS.has(rule.key)) return YES_NO_QUESTION.test(asked) || asked.length <= 40;
    if (rule.kinds === DATE) return asked.length <= 40 || ASKS_DATE.test(asked);
    return true;
  }

  function leadOf(primary) {
    if (primary.length <= 120) return primary;
    const lead = primary.slice(0, primary.indexOf("?") + 1);
    return lead && lead.length <= (YES_NO_QUESTION.test(lead) ? 260 : 120) ? lead : "";
  }

  function firstRule(textToTest, d, all) {
    if (!textToTest) return null;
    const skipStrict = questiony(norm(d.label || ""));
    for (const rule of RULES) {
      if (!allowed(rule, d)) continue;
      if (rule.strict && skipStrict) continue;
      if (!rule.any.test(textToTest)) continue;
      if (rule.not && rule.not.test(rule.key === "needs_sponsorship" ? all.replace(EXAMPLES, "") : all)) continue;
      if (!fitsBox(rule, d, textToTest) || !fitsFact(rule, d, textToTest)) continue;
      return rule;
    }
    return null;
  }

  /**
   * Which fact a field asks for. Answers {key, via} where key is a fact key,
   * "question" (a written question to draft), "consent" (the applicant ticks
   * it), "never" (passwords, captchas, search) or null (unknown).
   */
  function match(d) {
    if (/previousworker/i.test(`${d.name} ${d.automation}`)) return { key: null, via: "previous-worker" };
    const h = hay(d);
    let found = matchField(d);
    if (looksAlike(found.key, h.primary)) found = isQuestion(d, h) ? { key: "question", via: "shape" } : { key: null, via: "look-alike" };
    const section = norm(d.section || "");
    if (SECTION_KEYS.includes(found.key) && (OTHER_SECTION.test(section) || OTHERS_SECTION.test(section))) return { key: null, via: "look-alike" };
    const personal = NAME_KEYS.has(found.key) || CONTACT_KEYS.has(found.key);
    return personal && OTHERS_SECTION.test(section) ? { key: null, via: "other-person" } : found;
  }

  function matchAll(fields) {
    const found = fields.map(match);
    const label = fields.map((d) => norm(d.label || d.aria || d.placeholder || ""));
    const keyAt = (i) => (found[i] ? found[i].key : null);
    const before = (i, test) => found.slice(0, Math.max(0, i)).some((m) => test(m.key));
    const ownPage = found.some((m) => m.key === "resume");
    const theirs = (i) => (found[i] = { key: null, via: "other-person" });

    fields.forEach((d, i) => {
      const related = RELATIONSHIP.test(label[i]);
      if (!related && !(found[i].via === "other-person" && /\bname\b/.test(label[i]))) return;
      const block = new Set();
      let first = i;
      let named = !related;
      if (related) {
        while (CONTACT_KEYS.has(keyAt(first - 1)) && !block.has(keyAt(first - 1))) block.add(keyAt(--first));
        named = Boolean(found[first - 1]) && found[first - 1].via === "other-person";
        if (keyAt(first - 1) === "full_name") {
          first -= 1;
          named = !ownPage || before(first, (k) => NAME_KEYS.has(k));
        } else {
          while (["first_name", "last_name"].includes(keyAt(first - 1)) && !block.has(keyAt(first - 1))) {
            block.add(keyAt(--first));
            named = !ownPage || before(first, (k) => NAME_KEYS.has(k));
          }
        }
        if (!named) return;
      }
      const start = first;
      let last = i;
      while (CONTACT_KEYS.has(keyAt(last + 1)) && !block.has(keyAt(last + 1)) && ((related && !ownPage) || before(start, (k) => k === keyAt(last + 1)))) block.add(keyAt(++last));
      for (let j = start; j <= last; j++) if (j !== i) theirs(j);
    });

    fields.forEach((d, i) => {
      if (keyAt(i) === "current_title" && label[i] === "title" && ["select", "combobox", "listbox"].includes(d.kind) && found.some((m) => m.key === "last_name")) found[i] = { key: null, via: "salutation" };
    });

    const files = fields.map((d, i) => i).filter((i) => fields[i].kind === "file" && found[i].key === "resume");
    const resumeBox = files.find((i) => found[i].via !== "guess") ?? files.find((i) => fields[i].required) ?? files[0];
    for (const i of files) if (i !== resumeBox && found[i].via === "guess") found[i] = { key: null, via: "other-file" };

    const asked = new Set();
    found.forEach((m, i) => {
      if (!BACKGROUND_KEYS.has(m.key)) return;
      const id = `${m.key}|${label[i]}`;
      if (asked.has(id)) found[i] = { key: null, via: "repeat" };
      asked.add(id);
    });
    return found;
  }

  function matchField(d) {
    const h = hay(d);
    if (NEVER_TOUCH.test(h.all) || SEARCH.test(h.primary || h.secondary) || d.kind === "password") return { key: "never", via: "rule" };
    if (BOT_TRAP.test(h.all)) return { key: "never", via: "bot-trap" };

    if (d.kind === "file") {
      // Ashby's "Autofill from resume" box reads the file and overwrites the
      // form with its own guesses; HireLoop fills the fields itself.
      if (d.siteAutofill || d.siteMatch || /\bauto-?fill\b/.test(h.primary)) return { key: null, via: "site-autofill" };
      const rule = firstRule(h.primary, d, h.all) || firstRule(h.secondary, d, h.all);
      if (rule) return { key: rule.key, via: "label" };
      // An upload says it wants the resume in its label, its question or the
      // heading above it ("Select files" under a transcript question does
      // not); any other document is the applicant's to attach.
      const context = norm([d.near, d.section, d.step].filter(Boolean).join(" "));
      const bare = !norm(String(d.near || "").replace(/\b(attach|upload|select|choose|browse|files?|drop|here|or|a|your|documents?)\b/gi, " ")).trim() && !/\b(transcript|portfolio|photo|picture|image|avatar|writing sample|other|additional|supporting)\b/.test(h.all);
      if (bare || (/\b(resume|résumé|cv|curriculum vitae)\b/.test(context) && !/\b(cover|transcript|portfolio|photo|picture|image|avatar|writing sample|other|additional|supporting)\b/.test(context))) {
        return { key: "resume", via: "guess" };
      }
      return { key: null, via: "none" };
    }

    if (PLACE_WISH.test(h.primary) && !/\brelocat/.test(h.primary)) return isQuestion(d, h) ? { key: "question", via: "shape" } : { key: null, via: "preference" };

    // One box of a date split in parts ("Month", "Year"): which date it is
    // lives in a heading this field doesn't carry, and an id such as
    // "startDate" is as often a past job's start as the applicant's.
    if (DATE_PART.test(h.primary)) {
      const asked = norm(d.asks || "");
      const rule = asked && firstRule(asked, { ...d, kind: "date", label: d.asks }, asked);
      const parts = { earliest_start: ["month", "day", "year"], graduation: ["month", "year"] }[rule && rule.key] || [];
      return parts.includes(h.primary) ? { key: `${rule.key}_${h.primary}`, via: "label" } : { key: null, via: "date-part" };
    }
    const part = END_PART.exec(h.primary);
    if (part) {
      // Only "End date" needs the Education heading: "Graduation year" and
      // "Completion year" name the school's date wherever they stand.
      const section = norm(d.section || "");
      if (part[1] === "start") {
        const of = EDUCATION.test(section) ? "school" : EMPLOYMENT.test(section) ? "job" : null;
        const fits = part[3] === "year" ? [...LIST_KINDS, "number", "text"] : LIST_KINDS;
        return of && fits.includes(d.kind) ? { key: `${of}_start_${part[3]}`, via: "section" } : { key: null, via: "date-part" };
      }
      if (part[1] === "end" && !EDUCATION.test(section)) return { key: null, via: "date-part" };
      // A year goes in a list or a box (live Greenhouse asks it in a number
      // box); a month only in a list, since a box's format is unknown.
      if (part[3] === "year" && (LIST_KINDS.includes(d.kind) || d.kind === "number" || d.kind === "text")) return { key: "graduation_year", via: "section" };
      if (part[3] === "month" && LIST_KINDS.includes(d.kind)) return { key: "graduation_month", via: "section" };
      return { key: null, via: "date-part" };
    }

    if (d.kind === "checkbox" && CONSENT.test(h.primary)) return { key: "consent", via: "rule" };
    if (EEO.includes(d.kind) && ((/^(i|by)\b/.test(h.primary) && CONSENT.test(h.primary)) || /\b(agree|consent) to (receiv(e|ing)|be(ing)? contacted)\b/.test(h.primary))) {
      return { key: "consent", via: "rule" };
    }

    const wider = widerScreenerOf(d);
    if (wider) return { key: wider, via: "screener-no" };
    const screener = screenerOf(d);
    if (screener) return { key: screener, via: "screener" };

    if (ANSWER_BOX.includes(d.kind) && CONTACT_EMPLOYER.test(h.primary) && !WITH_REASON.test(h.primary)) return { key: "contact_current_employer", via: "label" };

    if (OTHER_PERSON.test(h.primary) || OTHER_PERSON.test(h.secondary)) {
      // A written question about someone else is still drafted on request
      // (and reviewed); a short field about them is never filled.
      return isQuestion(d, h) && !THEIR_DETAILS.test(h.primary) && (d.kind === "textarea" || d.kind === "editable") ? { key: "question", via: "shape" } : { key: null, via: "other-person" };
    }

    if (d.after === "how_heard" && SOURCE_DETAIL.test(h.primary)) return { key: "how_heard_detail", via: "follow-up" };
    if (STATUS_FOLLOW_UP.test(h.primary) && EEO.includes(d.kind)) return { key: "work_authorization_status", via: "follow-up" };
    if (FOLLOW_UP.test(h.primary)) return isQuestion(d, h) ? { key: "question", via: "follow-up" } : { key: null, via: "follow-up" };

    // The name and date at the foot of a disability self-identification form
    // (CC-305; Lever and Workday) sign it: the applicant's to give
    // (live Lever, Palantir 2026-12-13). Its yes or no question is still asked.
    // Today's date goes in the box for it, the one beside a signature too.
    if (["text", "date"].includes(d.kind) && TODAY.test(h.primary)) return { key: "today", via: "label" };
    // How the applicant says their name: only they know it, so the AI
    // doesn't draft it (live Lever, 2026-12-13).
    if (/\bpron(ou|u)nc/.test(h.all)) return { key: null, via: "personal" };
    if (d.kind === "text" && /^(your )?full name$/.test(h.primary) && SIGNED_FORM.test(norm(d.section || "")) && !/signature/.test(h.all)) return { key: "full_name", via: "signed-name" };
    if (!EEO.includes(d.kind) && (SIGNED_FORM.test(norm(d.section || "")) || /\bsignature\b/.test(h.all))) return { key: null, via: "signature" };

    const tokens = String(d.autocomplete || "").toLowerCase().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      if (token === "off" || token === "on") continue;
      const key = AUTOCOMPLETE[token];
      if (key) return { key, via: "autocomplete" };
    }

    // The label first: a person reads it, so the form has to get it right.
    // Long labels are questions; their incidental words don't make a fact.
    const labelIsLong = h.primary.length > 120;
    let rule = firstRule(leadOf(h.primary), d, h.all);
    if (rule && rule.key === "earliest_start" && either(EDUCATION, EMPLOYMENT).test(norm(d.section || ""))) return { key: null, via: "section" };
    if (rule) return { key: rule.key, via: "label" };
    rule = firstRule(h.secondary, d, h.all);
    if (rule && !(labelIsLong && QUESTION_WORDS.test(h.primary))) return { key: rule.key, via: "attribute" };
    if (labelIsLong) {
      rule = firstRule(h.primary, d, h.all);
      if (rule && CHOICE.includes(d.kind) && d.kind !== "text") return { key: rule.key, via: "label" };
    }

    if (d.kind === "checkbox" && CONSENT.test(h.all)) return { key: "consent", via: "rule" };
    if (isQuestion(d, h)) return { key: "question", via: "shape" };
    return { key: null, via: "none" };
  }

  /** A written question: a free-text box whose label asks something. */
  function isQuestion(d, h) {
    if (OTHER_CHOICE.test(h.primary) || DATE_BOX.test(d.placeholder || "")) return false;
    if (d.kind === "textarea" || d.kind === "editable") return h.primary.length > 0 || h.secondary.length > 0;
    if (d.kind === "text") return h.primary.length >= 25 && QUESTION_WORDS.test(h.primary);
    // "How many years of relevant work experience do you have?" in a number
    // box: the AI answers it from the resume with a number.
    if (d.kind === "number") return h.primary.length >= 15 && QUESTION_WORDS.test(h.primary);
    return false;
  }

  const US_TEXT = /\bUnited States\b|(?<!\b(?:CONTACT|ABOUT|JOIN|FOLLOW|WITH|FOR|TO|OF) )\bU\.?S\.?A?\b|\bE-Verify\b|\b401\(?k\b|\bprotected veteran|, (A[KLRZ]|C[AOT]|DC|FL|GA|HI|I[ADL]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;
  const WORK_ELSEWHERE = /\b(work|sponsor\w*|visa|right)\b.*\b(UK|United Kingdom|Canada|EU|Europe|European Union|EEA|Ireland|Germany|France|Spain|Netherlands|Switzerland|Poland|Czechia|Czech Republic|Slovakia|Australia|New Zealand|India|Singapore|Japan|Hong Kong|Israel|Mexico|Brazil)\b/;

  function inUnitedStates(text, labels = []) {
    return US_TEXT.test(text || "") && !labels.some((l) => WORK_ELSEWHERE.test(l) && !/\bUnited States\b|\bU\.?S\.?A?\b/.test(l));
  }

  function abroad(text, labels = []) {
    if (inUnitedStates(text, labels)) return false;
    return either(ELSEWHERE, PLACES_ELSEWHERE).test(norm(text || "")) || labels.some((l) => WORK_ELSEWHERE.test(l));
  }

  return { match, matchAll, abroad, inUnitedStates, RULES, AUTOCOMPLETE, hay };
});
