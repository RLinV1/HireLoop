// One Chrome side panel per window. Keep each document's editor mounted
// across tab switches so unfinished drafts stay with their own form.
"use strict";

function sidebar({ resetPage, say }) {
  const $ = (id) => document.getElementById(id);
  const reviews = new Map();
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "Form to review");
  $("reviews").appendChild(picker);
  let windowId;
  let active;
  let settings = false;
  let signedIn = false;

  function draw() {
    const forms = [...reviews.values()].filter((r) => r.tabId === active).sort((a, b) => a.frameId - b.frameId);
    const selected = forms.find((r) => r.key === picker.value) || forms.find((r) => r.hasFields) || forms[0];
    picker.hidden = forms.length < 2;
    picker.replaceChildren(...forms.map((r, i) => new Option(r.frameId ? `Embedded form ${i}` : "Main page", r.key)));
    if (selected) picker.value = selected.key;
    for (const r of reviews.values()) r.container.hidden = r !== selected;
    $("reviews").hidden = !selected || settings;
    $("home").hidden = !$("reviews").hidden;
    $("settings").hidden = !signedIn || !selected;
    $("settings").textContent = settings ? "Back to review" : "Settings";
    $("start").hidden = Boolean(selected);
  }

  picker.onchange = draw;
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
    draw();
  }

  function receive(message, sender) {
    if (message?.type !== "reviewReady" || sender.id !== chrome.runtime.id ||
        !sender.tab || sender.tab.windowId !== windowId || !sender.documentId) return;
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
    const r = { key, tabId, documentId, frameId, port, container, id: message.id, hasFields: message.results.length || message.account };
    reviews.set(key, r);
    port.onDisconnect.addListener(() => drop(r));
    $("reviews").appendChild(container);

    async function call(action, arg) {
      const reply = await chrome.tabs.sendMessage(tabId, {
        type: "reviewAction", id: message.id, action, arg,
      }, { documentId });
      if (!reply?.ok) throw new Error(reply?.error || "The form is no longer available.");
      return reply.data;
    }
    const report = (err) => { if (active === tabId) say(err.message, true); };
    globalThis.__jfh.panel.render(document, {
      ...message,
      onShow: (index) => call("show", index).catch(report),
      onRefill: () => call("refill").catch(report),
      onClose: () => { call("close").catch(report); drop(r); },
      onDraft: (row) => call("draft", row.d.index),
      onInsert: (row, value) => call("insert", { index: row.d.index, value }),
      // Auto-draft (Settings: "Draft written answers with my AI model"): on
      // unless turned off; off, the panel drafts only on a click.
      onAiStatus: async () => {
        const { autoDraft } = await chrome.storage.local.get("autoDraft");
        return autoDraft === false ? { off: true } : call("ai");
      },
      onFillAnswer: (row, value) => call("fillAnswer", { index: row.d.index, value }),
      onAskClaude: ({ questions, coverLetter }) => call("ask", {
        questions: questions.map(({ id, r }) => ({ id, index: r.d.index })), coverLetter,
      }),
      onClaudeAnswers: (id) => call("answers", id),
      onCancelClaude: (id) => call("cancel", id),
      onWriteLetter: () => call("write"),
      onLetterLookup: (id) => call("lookup", id),
      onUseLetter: (letter) => call("use", letter),
      onResumes: () => call("resumes"),
      onChooseResume: (choice) => call("choose", choice),
      onScore: (request) => call("score", request),
      onTrack: (job) => call("track", job),
      onConnections: () => call("connections"),
      onConnectionNote: (request) => call("note", request),
      onConnectionSearch: (request) => call("search", request),
    }, container);
    if (tabId === active) {
      settings = false;
      say(message.error || "", Boolean(message.error));
      if (!old && r.hasFields && !reviews.get(picker.value)?.hasFields) picker.value = "";
    }
    draw();
  }

  function activate(tabId) {
    active = tabId;
    settings = false;
    resetPage();
    draw();
    // This reaches only frames already injected by a user gesture.
    chrome.tabs.sendMessage(tabId, { type: "getReview" }).catch(() => {});
  }

  chrome.runtime.onMessage.addListener(receive);
  chrome.tabs.onActivated.addListener((info) => {
    if (info.windowId === windowId) activate(info.tabId);
  });
  chrome.tabs.onUpdated.addListener((id, info) => {
    if (id === active && (info.status === "loading" || info.url)) resetPage();
  });
  chrome.tabs.onRemoved.addListener((id) => {
    for (const r of reviews.values()) if (r.tabId === id) drop(r);
  });
  chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    if (!tab) return;
    windowId = tab.windowId;
    activate(tab.id);
  });

  return (ready) => {
    signedIn = ready;
    if (!ready) {
      for (const r of reviews.values()) drop(r);
      settings = false;
    }
    draw();
  };
}
