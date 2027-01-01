// The job a page is for: its company and title, from the address and the
// page's own title and headings. Pure. Used to prefill "Track this
// application" (the applicant confirms both) and to give a drafted answer
// its context.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { job: api });
})(globalThis, function () {
  "use strict";

  function pretty(slug) {
    if (!slug) return "";
    return decodeURIComponent(slug)
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function spelledOut(slug, pageTitle) {
    const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
    return String(pageTitle || "").split(/\s+[-–—|]\s+/).find((part) => /\s/.test(part.trim()) && plain(part) === plain(slug)) || "";
  }

  function postingAddress(url, html) {
    const at = /^https:\/\/[^/]*(?:smartrecruiters\.com|smartr\.me)\/oneclick-ui\/company\/([^/?#]+)\/publication\/([\w-]+)/.exec(String(url || ""));
    if (!at || !html.includes(at[2])) return null;
    const ids = new Set(Array.from(html.matchAll(/publicationExternalId\\?"\s*:\s*\\?"(\d{9,})/g), (m) => m[1]));
    return ids.size === 1 ? `https://jobs.smartrecruiters.com/${at[1]}/${[...ids][0]}` : null;
  }

  // Job systems whose address names the company.
  const SYSTEMS = [
    { name: "Greenhouse", host: /(^|\.)greenhouse\.io$/, company: (u) => u.pathname.split("/")[1] },
    { name: "Lever", host: /(^|\.)lever\.co$/, company: (u) => u.pathname.split("/")[1] },
    { name: "Ashby", host: /(^|\.)ashbyhq\.com$/, company: (u) => u.pathname.split("/")[1] },
    { name: "Workday", host: /\.myworkdayjobs\.com$|\.myworkdaysite\.com$/, company: (u) => u.hostname.split(".")[0] },
    { name: "SmartRecruiters", host: /(^|\.)(smartrecruiters\.com|smartr\.me)$/, company: (u) => (u.pathname.match(/^\/oneclick-ui\/company\/([^/]+)/) || u.pathname.split("/"))[1] },
    { name: "Eightfold", host: /\.eightfold\.ai$/, company: (u) => u.hostname.split(".")[0] },
  ];

  function systemOf(url) {
    try {
      const u = new URL(url);
      return SYSTEMS.find((s) => s.host.test(u.hostname)) || null;
    } catch {
      return null;
    }
  }

  const NOISE = /\b(job application|apply( now)?|application form|careers?|jobs?)\b/i;

  const LEGAL = /^(technologies|technology|tech|inc\.?|incorporated|llc|ltd\.?|corp\.?|corporation|co\.?|company|labs|group|holdings|systems|software|solutions|gmbh|plc)$/i;

  const HEADING = "h1, h2.posting-headline, .posting-headline h2, .posting-header h2, h2.banner__text__title, [data-automation-id='jobPostingHeader']";

  function titleFrom(pageTitle, company) {
    if (!pageTitle) return "";
    // "Backend Intern - Initech", "Job Application for Backend Intern at Initech", "Initech | Backend Intern"
    let t = pageTitle.replace(/^(job|submit) application for\s+/i, "");
    const at = t.match(/^(.*?)\s+at\s+(.+)$/i);
    if (at) t = at[1];
    const lowerCompany = (company || "").toLowerCase();
    const isCompany = (p) => {
      const l = p.toLowerCase();
      return l === lowerCompany || (!!lowerCompany && l.startsWith(lowerCompany + " ") && l.slice(lowerCompany.length).trim().split(/\s+/).every((w) => LEGAL.test(w)));
    };
    const blocks = t.split(/\s+[|·@]\s+/).filter((block) => block.trim());
    for (const block of blocks) {
      const parts = block.split(/(\s+[-–—]\s+)/);
      let title = "";
      for (let i = 0; i < parts.length; i += 2) {
        const part = parts[i].trim();
        if (part && !isCompany(part) && !NOISE.test(part)) title += (title && parts[i - 1]) + part;
      }
      if (title) return title;
    }
    return (blocks[0] || "").split(/\s+[-–—]\s+/)[0].trim();
  }

  /**
   * {company, title} for a page: `url`, `pageTitle` (document.title),
   * `siteName` (og:site_name), `ogTitle` and `heading` (the first h1).
   */
  function guessJob({ url, pageTitle, siteName, ogTitle, heading }) {
    const system = systemOf(url);
    let company = siteName || "";
    if (system) {
      try {
        const slug = system.company(new URL(url));
        if (slug && !company) company = spelledOut(slug, pageTitle) || pretty(slug);
      } catch {
        /* keep the site name */
      }
    }
    if (!company) {
      // "Job Application for Backend Intern at Initech"
      for (const t of [pageTitle, ogTitle]) {
        const at = String(t || "").match(/^(?:job application for\s+)?.+?\s+at\s+([^|–—-]+?)\s*$/i);
        if (at) {
          company = at[1];
          break;
        }
      }
    }
    if (!company && url) {
      try {
        const hostname = new URL(url).hostname;
        // An address with no name in it (an IP, this computer) says nothing.
        if (!/^[\d.]+$|^\[|^localhost$|\.local(host)?$/.test(hostname) && hostname.includes(".")) {
          company = pretty(hostname.replace(/^(www|careers|jobs|apply)\./, "").split(".")[0]);
        }
      } catch {
        company = "";
      }
    }
    const title = (heading && heading.length <= 120 && !NOISE.test(heading) ? heading : "") || titleFrom(ogTitle || pageTitle, company);
    return { company: company.trim(), title: title.replace(/&amp;/g, "&").trim(), system: system ? system.name : null };
  }

  const STEP_NAME = /^(create account|sign in|log in|sign up|my information|my experience|application questions|voluntary disclosures|self identify|review|apply|job application|careers?)$/i;

  /** The job an open page is for, before any fill: never the name of a form step. */
  function previewJob(url, pageTitle) {
    const found = guessJob({ url, pageTitle });
    let title = STEP_NAME.test(found.title.trim()) ? "" : found.title;
    if (!title && found.system === "Workday") {
      let path = String(url || "");
      try {
        path = decodeURIComponent(path);
      } catch {
        path = String(url || "");
      }
      const m = path.match(/\/job\/[^/?#]+\/([^/?#]+?)(?:_[A-Za-z]*\d[\w-]*)?(?:[/?#]|$)/);
      if (m) title = pretty(m[1].replace(/^XMLNAME-/, ""));
    }
    return { company: found.company, title };
  }

  function pageJob(doc) {
    const meta = (name) => doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute("content") || "";
    const page = { url: doc.location.href, pageTitle: doc.title, siteName: meta("og:site_name"), ogTitle: meta("og:title") };
    const company = guessJob(page).company.toLowerCase();
    const headings = Array.from(doc.querySelectorAll(HEADING), (h) => (h.innerText || h.textContent || "").trim());
    return guessJob({ ...page, heading: headings.find((h) => h && h.toLowerCase() !== company) || "" });
  }

  function openJob(doc) {
    const { company, title } = pageJob(doc);
    return { company, title: STEP_NAME.test(title) ? previewJob(doc.location.href, doc.title).title : title };
  }

  function pageText(doc) {
    const text = (doc.body && (doc.body.innerText || doc.body.textContent)) || "";
    return text.slice(0, MAX_TEXT);
  }

  const MAX_TEXT = 40000;
  const ENOUGH = 200;
  const CHROME = "nav, footer, form, script, style, noscript, template, svg, dialog, button, select, textarea, [role=navigation], [role=contentinfo], [role=banner], [role=dialog], [id*=cookie i], [class*=cookie i]";
  const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIGURE|H[1-6]|HEADER|HR|LI|MAIN|OL|P|PRE|SECTION|TABLE|TR|UL)$/;

  function words(root, shown) {
    let out = "";
    const read = (node) => {
      if (node.nodeType === 3) {
        out += node.data.replace(/\s+/g, " ");
        return;
      }
      if (node.nodeType !== 1 || (node !== root && node.matches(CHROME))) return;
      if (node.tagName === "HEADER" && !node.closest("main, article, [role=main]")) return;
      if (shown && node.checkVisibility && !node.checkVisibility()) return;
      const block = BLOCK.test(node.tagName);
      if (block || node.tagName === "BR") out += "\n";
      node.childNodes.forEach(read);
      if (block) out += "\n";
    };
    read(root);
    return out.replace(/ *\n */g, "\n").replace(/ {2,}/g, " ").replace(/\n{2,}/g, "\n").trim();
  }

  function postings(value) {
    if (Array.isArray(value)) return value.flatMap(postings);
    if (!value || typeof value !== "object") return [];
    return [].concat(value["@type"]).includes("JobPosting") ? [value] : postings(value["@graph"]);
  }

  function postedText(doc) {
    const found = [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
      try {
        return postings(JSON.parse(script.textContent));
      } catch {
        return [];
      }
    });
    if (found.length !== 1 || typeof found[0].description !== "string") return "";
    const plain = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const title = plain(found[0].title);
    if (!title || !plain(`${doc.querySelector(HEADING)?.textContent} ${doc.title}`).includes(title)) return "";
    const parse = (html) => words(new doc.defaultView.DOMParser().parseFromString(html, "text/html").body, false);
    try {
      const once = parse(found[0].description);
      return /<\/?[a-z][^>]*>/i.test(once) ? parse(once) : once;
    } catch {
      return "";
    }
  }

  function jobText(doc) {
    const posted = postedText(doc);
    if (posted.length >= ENOUGH) return posted.slice(0, MAX_TEXT);
    const mains = doc.querySelectorAll("main, [role=main]");
    const text = doc.body ? words(mains.length === 1 ? mains[0] : doc.body, true) : "";
    return text.length >= ENOUGH ? text.slice(0, MAX_TEXT) : pageText(doc);
  }

  const CLOSED = [
    { host: /^jobs\.(eu\.)?lever\.co$/, text: /\bjob posting you['’]re looking for might have closed, or it has been removed\b/i },
    { host: /^jobs\.ashbyhq\.com$/, text: /^\s*(Job|Page) not found\s+The (job|page) you requested was not found\b/i },
    { host: /^(job-)?boards\.(eu\.)?greenhouse\.io$/, path: /^\/[^/]+\/?$/, query: /[?&]error=true\b/ },
    { host: /^(job-)?boards\.(eu\.)?greenhouse\.io$/, text: /\bjob you are looking for is no longer open\b/i },
    { host: /\.icims\.com$/, path: /^\/jobs\/search\/?$/, query: /[?&]notFound=1\b/ },
    { host: /\.oraclecloud\.com$/, text: /\bThis job is no longer available\b/i },
    { host: /\.(myworkdayjobs|myworkdaysite)\.com$/, path: /\/job\//, text: /\bThe page you are looking for doesn['’]t exist\b/i },
    { host: /^apply\.workable\.com$/, query: /[?&]not_found=true\b/ },
  ];

  function closedPosting(url, text) {
    let u;
    try {
      u = new URL(url);
    } catch {
      return false;
    }
    return CLOSED.some((c) => c.host.test(u.hostname) && (!c.path || c.path.test(u.pathname)) && (c.query ? c.query.test(u.search) : c.text.test(text || "")));
  }

  return { closedPosting, guessJob, jobText, openJob, pageJob, pageText, postingAddress, previewJob, systemOf, pretty, titleFrom, HEADING };
});
