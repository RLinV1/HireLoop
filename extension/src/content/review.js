// Keep the actual fields and fill callbacks in this document's isolated
// world. The side panel gets display data and opaque row numbers only.
(function () {
  "use strict";
  const ns = globalThis.__jfh;
  if (ns.review) return; // Reinjection uses this document's existing listeners.
  let current;
  let sequence = 0;
  let last = null;

  function announce() {
    if (!current || !chrome.runtime?.id) return;
    // The shortcut can finish before Chrome loads the sidebar. The sidebar
    // asks again on startup and when a tab becomes active.
    chrome.runtime.sendMessage({ type: "reviewReady", ...current.display }).catch(() => {});
  }

  function show(view) {
    const rows = [];
    function describe(row) {
      const { kind, label, aria, placeholder, name, filled } = row.d;
      const { key, status, reason, value, coverLetter } = row;
      const index = rows.push(row) - 1;
      return {
        d: { kind, label, aria, placeholder, name, filled, index }, key, status, reason, coverLetter,
        value: key === "account_password" ? "••••••••" : value,
      };
    }
    const { job, notice, embedded, webUrl, error, account } = view;
    const display = {
      id: ++sequence, job, notice, embedded, webUrl, error,
      results: (view.results || []).map(describe),
      account: account && { ...account, results: account.results.map(describe) },
    };
    current = { view, rows, display };
    announce();
  }

  function clear() {
    current?.view.onClose();
    current = null;
  }

  function trusted(sender) {
    return sender.id === chrome.runtime.id && sender.url === `chrome-extension://${chrome.runtime.id}/src/popup/popup.html`;
  }

  // Chrome disconnects this port when the sidebar closes or the document
  // goes away. The review stays for the next time it opens. A previous
  // review must never pause its replacement.
  chrome.runtime.onConnect.addListener((port) => {
    if (!trusted(port.sender) || !current || port.name !== `review:${current.display.id}`) {
      port.disconnect();
      return;
    }
    current.port = port;
    current.view.onPanel?.(true);
    port.onDisconnect.addListener(() => {
      void chrome.runtime?.lastError;
      if (current?.port !== port) return;
      current.port = null;
      current.view.onPanel?.(false);
    });
  });

  function reveal(el) {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.setAttribute("data-jfh-flash", "");
    setTimeout(() => el.removeAttribute("data-jfh-flash"), 1200);
  }

  function nextNeed() {
    if (!current) return;
    const { view, rows } = current;
    const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & 4);
    const open = rows.filter((r) => r.status === "needs" && r.d.el?.isConnected)
      .map(({ d }) => ({ el: d.el, box: view.targetOf(d) }))
      .sort((a, b) => (a.el === b.el ? 0 : follows(a.el, b.el) ? -1 : 1));
    const to = (last?.isConnected && open.find((o) => follows(last, o.el))) || open[0];
    if (!to) return;
    last = to.el;
    reveal(to.box);
    to.el.focus({ preventScroll: true });
  }

  async function act({ id, action, arg }) {
    if (!current || current.display.id !== id) throw new Error("This form changed. Fill the page again.");
    const { view, rows } = current;
    switch (action) {
      case "show": {
        const el = view.targetOf(rows[arg].d);
        if (el) reveal(el);
        return;
      }
      case "next": return nextNeed();
      case "password": {
        const row = rows[arg];
        if (row?.key !== "account_password") throw new Error("That box is not a password this filled.");
        return row.d.el.value;
      }
      case "refill": return view.onRefill();
      case "clear": return view.onClear();
      case "write": return view.onWriteLetter();
      case "lookup": return view.onLetterLookup(arg);
      case "use": return view.onUseLetter(arg);
      case "resumes": return view.onResumes();
      case "choose": return view.onChooseResume(arg);
      case "score": return view.onScore(arg);
      default: throw new Error("Unknown review action.");
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    // A new server address or account, from the service worker (extension
    // storage is locked to the extension's own pages). Only those pages and
    // the worker can message a tab, and they have no tab of their own.
    if (message?.type === "reviewReset" && sender.id === chrome.runtime.id && !sender.tab) {
      clear();
      return false;
    }
    // Auto Apply's Submit for me, from the service worker only (src/queue.js).
    if (message?.type === "autoSubmit" && sender.id === chrome.runtime.id && !sender.tab) {
      respond({ ok: true, data: Boolean(ns.autoSubmit && ns.autoSubmit()) });
      return false;
    }
    if (message?.type === "nextNeed" && sender.id === chrome.runtime.id && !sender.tab) {
      nextNeed();
      return false;
    }
    if (!trusted(sender)) return false;
    if (message.type === "stopFill") {
      if (ns.stopFill) ns.stopFill();
      respond({ ok: true });
      return false;
    }
    if (message.type === "fillState") {
      respond({ busy: running });
      return false;
    }
    if (message.type === "getReview") {
      announce();
      respond(true);
      return false;
    }
    if (message.type !== "reviewAction") return false;
    act(message).then(
      (data) => respond({ ok: true, data }),
      (err) => respond({ ok: false, error: err.message }),
    );
    return true;
  });
  let running = false;
  Object.defineProperty(ns, "running", {
    configurable: true,
    get: () => running,
    set(value) {
      running = Boolean(value);
      if (chrome.runtime?.id) chrome.runtime.sendMessage({ type: "fillBusy", busy: running }).catch(() => {});
    },
  });
  ns.review = { show };
})();
