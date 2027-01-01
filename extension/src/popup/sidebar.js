// One Chrome side panel per window. Keep each document's editor mounted
// across tab switches so unfinished drafts stay with their own form.
"use strict";

function sidebar({ resetPage, say, send, fill, allow, framed = false }) {
  const $ = (id) => document.getElementById(id);
  const reviews = new Map();
  const filling = new Map();
  let windowId;
  let active;
  let settings = false;
  let ownTab = null;
  let signedIn = false;
  let previewKey = null;
  let declined = null;
  const scores = new Map();
  let setPreviewBusy = null;
  const preview = document.createElement("div");
  preview.className = "review";
  $("reviews").appendChild(preview);

  const activeBusy = () => {
    const found = [...filling].find(([k]) => k.startsWith(`${active}:`));
    return found ? found[1] : null;
  };
  const STOP_WAIT_MS = 3000;

  function cancelFill() {
    const keys = [...filling.keys()].filter((k) => k.startsWith(`${active}:`));
    for (const k of keys) filling.get(k).stopping = true;
    chrome.tabs.sendMessage(active, { type: "stopFill" }).catch(() => {});
    draw();
    setTimeout(() => {
      for (const k of keys) if (filling.get(k)?.stopping) filling.delete(k);
      draw();
    }, STOP_WAIT_MS);
  }
  let watch = null;

  function checkFilling() {
    if (!filling.size) {
      clearInterval(watch);
      watch = null;
      return;
    }
    for (const key of [...filling.keys()]) {
      const [tabId, frameId] = key.split(":").map(Number);
      chrome.tabs.sendMessage(tabId, { type: "fillState" }, { frameId })
        .then((reply) => reply?.busy || Promise.reject(new Error("idle")))
        .catch(() => { filling.delete(key); draw(); });
    }
  }

  const track = (tabId, frameId) => async () => {
    const reply = await send({ type: "trackPage", tabId, frameId });
    if (!reply.ok) throw new Error(reply.error);
    return reply.data === "saved" ? "This job is on your Tracker." : "Already on your Tracker.";
  };

  const JOB_ADDRESS = /job|career|position|opening|vacanc|requisition|apply|recruit|hiring/i;

  function looksLikeJob(url) {
    try {
      const { hostname, pathname } = new URL(url);
      return JOB_ADDRESS.test(hostname + pathname);
    } catch {
      return false;
    }
  }

  const resumesAt = async (tabId, pageUrl) => {
    const reply = await send({ type: "resumes", tabId, pageUrl });
    if (!reply.ok) throw new Error(reply.error);
    return reply.data;
  };

  async function drawPreview() {
    if (!signedIn || active == null) return;
    const tab = await chrome.tabs.get(active).catch(() => null);
    if (!tab || tab.id !== active) return;
    const key = `${tab.id}:${tab.url || ""}:${tab.title || ""}`;
    if (key === previewKey) return;
    previewKey = key;
    const { job, panel } = globalThis.__jfh;
    const press = (needsAccess) => async () => {
      const id = active;
      const access = needsAccess ? allow() : null;
      if (access && !(await access)) {
        declined = id;
        previewKey = null;
        say("Can't fill this page. Click the HireLoop toolbar icon on the application tab to grant access, then try again.", true);
        return draw();
      }
      if (access) {
        declined = null;
        previewKey = null;
        draw();
      }
      setPreviewBusy?.({ since: Date.now() });
      if (!(await fill(id))) return draw();
      setTimeout(draw, 1500);
    };
    const common = {
      results: [], preview: true, idle: "Fill",
      onRefill: press(!tab.url),
      onBusy: (set) => { setPreviewBusy = set; set(activeBusy()); },
      onCancel: cancelFill,
    };
    if (!tab.url) {
      panel.render(document, { ...common, noPage: true, declined: declined === tab.id, job: {} }, preview);
      return;
    }
    let loading;
    const resumes = () => (loading ??= resumesAt(tab.id, tab.url));
    const tracking = { onTrack: track(tab.id, 0), onListed: async () => Boolean((await resumes()).job_posting_id) };
    const hiring = job.systemOf(tab.url) || (await send({ type: "hiringHost", url: tab.url })).data === true;
    if (!hiring) {
      panel.render(document, { ...common, ...(looksLikeJob(tab.url) ? tracking : {}), notJob: true, job: {} }, preview);
      return;
    }
    const found = job.previewJob(tab.url, tab.title || "");
    const ask = async (message) => {
      const reply = await send({ ...message, tabId: tab.id, pageUrl: tab.url || "" });
      if (!reply.ok) throw new Error(reply.error);
      return reply.data;
    };
    panel.render(document, {
      ...common, ...tracking, job: found,
      onResumes: resumes,
      onChooseResume: async (option) => {
        await ask({ type: "chooseResume", choice: { kind: option.kind, id: option.id, name: option.name } });
        return `Using ${option.name} on this tab.`;
      },
      onScore: async ({ resume, refine }) => {
        const at = `${tab.url}|${resume.kind}:${resume.id}`;
        const kept = scores.get(at);
        if (kept && (!refine || kept.refined)) return kept;
        const result = await ask({
          type: "atsScore", ...globalThis.jfhAts.pageRequest({ title: found.title, text: "" }), resume, refine: Boolean(refine),
        });
        scores.set(at, result);
        return result;
      },
    }, preview);
  }

  async function drawReason() {
    const stored = await chrome.storage?.session?.get("queueTabs");
    const reason = stored?.queueTabs?.[active]?.reason;
    const line = $("queue-reason");
    line.textContent = reason ? globalThis.jfhQueue.REASONS[reason] || "" : "";
    line.hidden = !line.textContent || !signedIn;
  }

  chrome.storage?.onChanged.addListener((changes, area) => {
    if (area === "session" && changes.queueTabs) drawReason();
  });

  let appliedTurn = 0;

  async function drawApplied() {
    const turn = ++appliedTurn;
    const reply = signedIn && active != null ? await send({ type: "applied", tabId: active }) : null;
    if (turn !== appliedTurn) return;
    const fact = reply?.ok && reply.data?.line ? reply.data : null;
    const line = $("applied");
    line.hidden = !fact;
    line.textContent = fact ? `You already applied to this job. ${fact.line}. ` : "";
    if (fact?.link) {
      const link = Object.assign(document.createElement("a"), { href: fact.link, target: "_blank", rel: "noopener noreferrer", textContent: "View in Tracker" });
      line.append(link);
    }
  }

  function hideApplied() {
    appliedTurn += 1;
    $("applied").hidden = true;
  }

  function draw() {
    drawReason();
    drawApplied();
    // The application alone: of a page's forms, the one with the most fields
    // HireLoop knows. A menu of the others confused people (2026-12-24).
    const selected = [...reviews.values()].filter((r) => r.tabId === active)
      .sort((a, b) => b.known - a.known || a.frameId - b.frameId)[0];
    for (const r of reviews.values()) r.container.hidden = r !== selected;
    preview.hidden = Boolean(selected);
    $("reviews").hidden = settings;
    $("home").hidden = !settings;
    $("settings").hidden = !signedIn;
    $("settings").textContent = settings ? "Back to review" : "Settings";
    setPreviewBusy?.(activeBusy());
    for (const r of reviews.values()) r.setBusy?.(filling.get(r.key) || null);
    if (!selected && !settings) drawPreview();
  }

  $("settings").onclick = () => {
    settings = !settings;
    say("");
    draw();
  };

  function drop(r) {
    if (reviews.get(r.key) !== r) return;
    reviews.delete(r.key);
    r.container.remove();
    r.port.disconnect();
    filling.delete(r.key);
    draw();
  }

  const ours = (tab) => Boolean(tab) && (framed ? tab.id === active : tab.windowId === windowId);

  function busyChanged(message, sender) {
    if (sender.id !== chrome.runtime.id || !ours(sender.tab)) return;
    const key = `${sender.tab.id}:${sender.frameId}`;
    if (message.busy) {
      if (!filling.has(key)) filling.set(key, { since: Date.now() });
      watch ??= setInterval(checkFilling, 3000);
    } else filling.delete(key);
    draw();
  }

  function receive(message, sender) {
    if (message?.type === "fillBusy") return busyChanged(message, sender);
    if (message?.type === "iconClicked" && sender.id === chrome.runtime.id && !sender.tab) {
      previewKey = null;
      draw();
      return;
    }
    if (message?.type !== "reviewReady" || sender.id !== chrome.runtime.id ||
        !ours(sender.tab) || !sender.documentId) return;
    const { documentId, frameId } = sender;
    const tabId = sender.tab.id;
    const key = `${tabId}:${frameId}`;
    const old = reviews.get(key);
    if (old?.documentId === documentId && old.id >= message.id) return;
    if (old) drop(old);
    const port = chrome.tabs.connect(tabId, { documentId, name: `review:${message.id}` });
    const container = document.createElement("div");
    container.className = "review";
    container.dataset.tab = tabId;
    container.dataset.frame = frameId;
    container.dataset.review = message.id;
    const r = { key, tabId, documentId, frameId, port, container, id: message.id, known: message.account ? Infinity : message.results.filter((row) => row.key).length + message.results.length / 1000 };
    reviews.set(key, r);
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      drop(r);
    });
    $("reviews").appendChild(container);

    async function call(action, arg) {
      const reply = await chrome.tabs.sendMessage(tabId, {
        type: "reviewAction", id: message.id, action, arg,
      }, { documentId });
      if (!reply?.ok) throw new Error(reply?.error || "The form is no longer available.");
      return reply.data;
    }
    let loading;
    const resumes = () => (loading ??= call("resumes"));
    const listed = async () => {
      if ((await resumes()).job_posting_id) return true;
      const { url } = frameId ? await chrome.tabs.get(tabId) : {};
      return Boolean(url && (await resumesAt(tabId, url)).job_posting_id);
    };
    const report = (err) => { if (active === tabId) say(err.message, true); };
    globalThis.__jfh.panel.render(document, {
      ...message,
      onShow: (index) => call("show", index).catch(report),
      onNext: () => call("next").catch(report),
      onPassword: (index) => call("password", index).catch(report),
      onRefill: () => call("refill").catch(report),
      onClear: () => call("clear").catch(report),
      onTrack: track(tabId, frameId),
      onListed: listed,
      onBusy: (set) => { r.setBusy = set; set(filling.get(key) || null); },
      onCancel: cancelFill,
      onWriteLetter: () => call("write"),
      onLetterLookup: (id) => call("lookup", id),
      onUseLetter: (letter) => call("use", letter),
      onResumes: resumes,
      onChooseResume: (choice) => call("choose", choice),
      onViewResume: async (r) => {
        const reply = await send({ type: "resumeFile", kind: r.kind, id: r.id });
        if (!reply.ok) throw new Error(reply.error);
        await globalThis.jfhResumeView.open(reply.data, r.name, {
          atob: (b) => atob(b), Blob, URL,
          openTab: (url) => chrome.tabs.create({ url }),
          save: (url, name) => Object.assign(document.createElement("a"), { href: url, download: name }).click(),
          later: (fn, ms) => setTimeout(fn, ms),
        });
      },
      onScore: (request) => call("score", request),
    }, container);
    if (tabId === active) {
      settings = false;
      say(message.error || "", Boolean(message.error));
    }
    draw();
  }

  function activate(tabId) {
    active = tabId;
    settings = ownTab === tabId;
    hideApplied();
    resetPage(tabId);
    draw();
    // This reaches only frames already injected by a user gesture.
    chrome.tabs.sendMessage(tabId, { type: "getReview" }).catch(() => {});
  }

  chrome.runtime.onMessage.addListener(receive);
  chrome.tabs.onActivated.addListener((info) => {
    if (!framed && info.windowId === windowId) activate(info.tabId);
  });
  chrome.tabs.onUpdated.addListener((id, info) => {
    if (info.status === "loading") for (const k of [...filling.keys()]) if (k.startsWith(`${id}:`)) filling.delete(k);
    if (id === active && (info.status === "loading" || info.url)) {
      hideApplied();
      resetPage(id);
    }
    if (id === active && (info.url || info.title || info.status === "complete")) draw();
  });
  chrome.tabs.onRemoved.addListener((id) => {
    for (const r of reviews.values()) if (r.tabId === id) drop(r);
  });
  Promise.all([chrome.tabs.query({ active: true, currentWindow: true }), chrome.tabs.getCurrent()]).then(([[front], own]) => {
    const tab = framed ? own : front;
    ownTab = framed ? null : own?.id ?? null;
    if (!tab) return;
    windowId = tab.windowId;
    activate(tab.id);
  });

  return (ready) => {
    signedIn = ready;
    if (!ready) {
      previewKey = null;
      scores.clear();
      for (const r of reviews.values()) drop(r);
      settings = ownTab === active;
    }
    draw();
  };
}
