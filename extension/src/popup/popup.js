// The popup: connect to the self-hosted server (asking Chrome for that one
// host permission), sign in, and fill the current tab.
/* global jfhServer */
"use strict";

const $ = (id) => document.getElementById(id);

function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (reply) => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(reply || { ok: false, error: "No answer from the extension." });
    });
  });
}

function say(text, error = false) {
  $("message").textContent = text || "";
  $("message").className = error ? "error" : "";
}

function show(id) {
  for (const section of ["connect", "sign-in", "ready"]) $(section).hidden = section !== id;
}

async function busy(button, work) {
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
  }
}

function draw(status) {
  $("server-a").textContent = status.apiUrl;
  $("server-b").textContent = status.apiUrl;
  if (!status.connected) {
    $("api-url").value = status.apiUrl || status.defaultApiUrl;
    show("connect");
  } else if (!status.signedIn) {
    if (status.email) $("email").value = status.email;
    show("sign-in");
  } else {
    $("who").textContent = status.email || "your account";
    const link = $("profile-link");
    let web = null;
    try {
      web = status.webUrl ? new URL(status.webUrl) : null;
    } catch {
      web = null;
    }
    if (web && (web.protocol === "https:" || web.protocol === "http:")) {
      link.href = new URL("/profile", web).href;
      link.hidden = false;
    } else {
      link.hidden = true;
    }
    show("ready");
  }
}

async function refresh() {
  const reply = await send({ type: "status" });
  if (reply.ok) draw(reply.data);
  else say(reply.error, true);
}

$("connect-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || $("connect-form").querySelector("button");
  busy(button, async () => {
    say("");
    const server = jfhServer.normalizeServer($("api-url").value);
    if (!server.ok) return say(server.error, true);
    // Asked here, in the click: Chrome only shows the prompt for a user gesture.
    const granted = await chrome.permissions.request({ origins: [server.pattern] });
    if (!granted) return say("The extension needs to reach your server to work.", true);
    const reply = await send({ type: "connect", apiUrl: server.base });
    if (!reply.ok) return say(reply.error, true);
    draw(reply.data);
  });
});

$("sign-in-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || $("sign-in-form").querySelector("button");
  busy(button, async () => {
    say("Signing in...");
    const reply = await send({ type: "signIn", email: $("email").value.trim(), password: $("password").value });
    $("password").value = "";
    if (!reply.ok) return say(reply.error, true);
    say("");
    draw(reply.data);
  });
});

$("fill").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) return say("No tab to fill.", true);
    const reply = await send({ type: "fillTab", tabId: tab.id });
    if (!reply.ok) return say(`Can't fill this page: ${reply.error}`, true);
    window.close();
  });
});

$("sign-out").addEventListener("click", async () => {
  const reply = await send({ type: "signOut" });
  if (reply.ok) draw(reply.data);
});

async function forget() {
  const status = await send({ type: "status" });
  const server = status.ok ? jfhServer.normalizeServer(status.data.apiUrl) : { ok: false };
  const reply = await send({ type: "disconnect" });
  if (server.ok) await chrome.permissions.remove({ origins: [server.pattern] }).catch(() => {});
  if (reply.ok) draw(reply.data);
}

$("disconnect").addEventListener("click", forget);
$("change-server").addEventListener("click", forget);

chrome.commands.getAll((commands) => {
  const fill = commands.find((c) => c.name === "fill-form");
  if (fill && fill.shortcut) $("shortcut").textContent = fill.shortcut;
});

refresh();
