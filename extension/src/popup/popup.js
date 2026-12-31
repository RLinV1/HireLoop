// The side panel: connect to the live site or a self-hosted server (asking Chrome for that one
// host permission), sign in, and fill the current tab.
/* global jfhServer */
"use strict";

const $ = (id) => document.getElementById(id);

// The version Release Please writes into manifest.json (docs/releases.md).
$("version").textContent = `v${chrome.runtime.getManifest().version}`;

const GONE = "HireLoop was updated. Reload this page to use it again.";

function send(message) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (reply) => {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(reply || { ok: false, error: "No answer from the extension." });
      });
    } catch {
      resolve({ ok: false, error: GONE });
    }
  });
}

for (const type of ["click", "change", "submit"]) {
  window.addEventListener(type, (event) => {
    if (chrome.runtime?.id) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    say(GONE, true);
  }, true);
}

function say(text, error = false) {
  $("message").setAttribute("aria-live", error ? "assertive" : "polite");
  $("message").textContent = text || "";
  $("message").className = error ? "error" : "";
}

function show(id) {
  for (const section of ["connect", "server", "sign-in", "ready"]) $(section).hidden = section !== id;
  $("server-settings").hidden = id !== "connect" && id !== "server";
  $("server-settings").textContent = id === "server" ? "Back" : "Settings";
  drawEnvelope(id === "ready");
  if (id !== "ready") {
    resetCode(codeTab);
    claudeText = "";
  }
  drawConnect(id === "ready");
  drawEmail(id === "ready");
  drawAccounts(id === "ready");
  showReviews(id === "ready");
}

let envelopeView = 0;
let connectView = 0;
let emailView = 0;
const SETTINGS_MS = 5000;
let accountsView = 0;
let accountsSaving = false;
let emailUrl = "";
let claudeText = "";
let claudeExpires = 0;
let mcpUrl = "";

async function drawEnvelope(ready) {
  const view = ++envelopeView;
  $("check-code").hidden = true;
  if (!ready) return;
  const reply = await send({ type: "gmailCodes" });
  if (view === envelopeView) $("check-code").hidden = !(reply.ok && reply.data);
}

async function busy(button, work) {
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
  }
}

let webPattern = "";

function draw(status) {
  $("server-a").textContent = status.apiUrl;
  $("server-b").textContent = status.apiUrl;
  webPattern = jfhServer.normalizeServer(status.webUrl || "").pattern || "";
  if (!status.connected) {
    const own = status.apiUrl && status.apiUrl !== jfhServer.DEFAULT_API_URL;
    $("api-url").value = own ? status.apiUrl : "";
    show(own ? "server" : "connect");
  } else if (!status.signedIn) {
    if (status.email) $("email").value = status.email;
    const live = status.apiUrl === jfhServer.DEFAULT_API_URL && Boolean(webPattern);
    $("sign-in-here").hidden = live;
    $("website-sign-in").hidden = !live;
    show("sign-in");
  } else {
    if (!$("sign-in").hidden) say("");
    $("who").textContent = status.email || "your account";
    const link = $("profile-link");
    let web = null;
    try {
      web = status.webUrl ? new URL(status.webUrl) : null;
    } catch {
      web = null;
    }
    const ai = $("ai-link");
    const answers = $("answers-link");
    const autoApply = $("auto-apply-link");
    if (web && (web.protocol === "https:" || web.protocol === "http:")) {
      link.href = new URL("/profile", web).href;
      link.hidden = false;
      answers.href = new URL("/profile#section-answers-by-site", web).href;
      answers.hidden = false;
      // Settings > AI Models: the local model and the Claude setup.
      ai.href = new URL("/settings/ai", web).href;
      ai.hidden = false;
      autoApply.href = new URL("/auto-apply", web).href;
      autoApply.hidden = false;
      emailUrl = new URL("/settings/notifications", web).href;
    } else {
      link.hidden = true;
      ai.hidden = true;
      answers.hidden = true;
      autoApply.hidden = true;
      emailUrl = "";
    }
    show("ready");
  }
}

async function refresh() {
  const reply = await send({ type: "status" });
  if (reply.ok) draw(reply.data);
  else say(reply.error, true);
}

function connectTo(address, button, web) {
  return busy(button, async () => {
    say("");
    const server = jfhServer.normalizeServer(address);
    if (!server.ok) return say(server.error, true);
    // Asked here, in the click: Chrome only shows the prompt for a user gesture.
    const granted = await chrome.permissions.request({
      origins: [server.pattern, ...(web ? [jfhServer.normalizeServer(web).pattern] : [])],
    });
    if (!granted) return say("The extension needs to reach your server to work.", true);
    const reply = await send({ type: "connect", apiUrl: server.base });
    if (!reply.ok) return say(reply.error, true);
    draw(reply.data);
    if (web && !reply.data.signedIn) await openWebsite();
  });
}

$("connect-live").addEventListener("click", (event) => connectTo(jfhServer.DEFAULT_API_URL, event.currentTarget, jfhServer.DEFAULT_WEB_URL));

$("connect-form").addEventListener("submit", (event) => {
  event.preventDefault();
  connectTo($("api-url").value, event.submitter || $("connect-form").querySelector("button"));
});

$("server-settings").addEventListener("click", () => {
  say("");
  show($("server").hidden ? "server" : "connect");
});

$("sign-in-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || $("sign-in-form").querySelector("button");
  busy(button, async () => {
    if (webPattern && (await chrome.permissions.request({ origins: [webPattern] }))) await send({ type: "autoApplyAllowed" });
    say("Signing in...");
    const password = $("password").value;
    $("password").value = "";
    const reply = await send({ type: "signIn", email: $("email").value.trim(), password });
    if (!reply.ok) return say(reply.error, true);
    say("");
    draw(reply.data);
  });
});

async function openWebsite() {
  const reply = await send({ type: "browserSignIn" });
  if (!reply.ok) return say(reply.error, true);
  say("Finish signing in on the page that opened.");
}

function signInOnWebsite(event) {
  busy(event.currentTarget, async () => {
    if (!webPattern) return say("Your server doesn't name its website. Sign in with your password.", true);
    const granted = await chrome.permissions.request({ origins: [webPattern] });
    if (!granted) return say("The extension needs to reach the HireLoop website to sign in there.", true);
    await openWebsite();
  });
}
$("browser-sign-in").addEventListener("click", signInOnWebsite);

function showRestart() {
  $("restart").hidden = false;
  $("new-version").hidden = true;
}

$("restart-button").addEventListener("click", () => send({ type: "restart" }));
chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id === chrome.runtime.id && !sender.tab && message?.type === "updated") showRestart();
});
send({ type: "newVersion" }).then(({ ok, data }) => {
  if (!ok || !data || !$("restart").hidden) return;
  $("new-version").hidden = false;
  $("new-version-line").textContent = `HireLoop ${data.version} is out. You have ${chrome.runtime.getManifest().version}.`;
  $("get-update").addEventListener("click", () => chrome.tabs.create({ url: data.url }));
});
send({ type: "stale" }).then((reply) => {
  if (reply.ok && reply.data) showRestart();
});

async function fillTab(tabId) {
  say("");
  const reply = await send({ type: "fillTab", tabId });
  if (reply.stale) showRestart();
  else if (!reply.ok) say("Can't fill this page. Click the HireLoop toolbar icon on the application tab to grant access, then try again.", true);
  return reply.ok;
}

// Asked in the Fill press itself, before any await: Chrome only shows the
// prompt for a user gesture. It is needed only when the person limited HireLoop's site access in Chrome.
function requestAccess() {
  return chrome.permissions.request({ origins: ["https://*/*", webPattern].filter(Boolean) }).then(async (granted) => {
    if (granted) await send({ type: "autoApplyAllowed" });
    return granted;
  });
}

$("sign-out").addEventListener("click", async () => {
  const reply = await send({ type: "signOut" });
  if (reply.ok) draw(reply.data);
});

// Forget server: the service worker signs out and removes every host
// permission the extension holds (the server's, the web app's and Auto
// Apply's https://*/*).
async function forget() {
  const reply = await send({ type: "disconnect" });
  if (reply.ok) draw(reply.data);
  return reply.ok;
}

async function changeServer() {
  if (await forget()) show("server");
}

function drawClaude(state) {
  $("claude-state").textContent = state.has_token
    ? `Access until ${new Date(state.expires_at).toLocaleDateString()}.${claudeText ? "" : " A new prompt stops the last one."}`
    : "Not set up yet.";
  $("claude-revoke").hidden = !state.has_token;
}

async function drawConnect(ready) {
  const view = ++connectView;
  $("connect-ai-here").hidden = framed;
  $("connect-ai-elsewhere").hidden = !framed;
  if (!ready || framed) return;
  const reply = await send({ type: "claudeToken" });
  if (view !== connectView) return;
  if (!reply.ok) {
    $("claude-state").textContent = reply.error;
    return;
  }
  drawClaude(reply.data);
  mcpUrl = reply.data.mcp_url;
  const open = isPublic(mcpUrl);
  $("chatgpt-copy").hidden = !open;
  $("chatgpt-state").textContent = open ? "Signs in on the website." : "Needs a server with a public https address.";
}

const TURN_ON = "Turn On Emails";
const CONNECT = "Connect Gmail";

function emailLine({ connected, address, canSend, error, from, on }) {
  if (from && !on && connected) return ["Every email is off. Your connected Gmail is only for verification codes.", TURN_ON];
  if (from) return on ? [`HireLoop emails you from ${from}.`, "Manage"] : ["Off. HireLoop can email you when a job is submitted or needs you.", TURN_ON];
  if (!connected) return ["HireLoop can email you from your own Gmail when a job is submitted or needs you.", CONNECT];
  if (!canSend) return [`Connected as ${address}, but HireLoop can't send emails from it.`, "Manage"];
  if (error) return [`Connected as ${address}. Last send failed: ${error}`, "Manage"];
  return [on ? `Connected as ${address}.` : `Connected as ${address}, but every email is turned off.`, "Manage"];
}

async function drawEmail(ready) {
  const view = ++emailView;
  if (!ready) {
    $("email-state").textContent = "";
    $("email-open").hidden = true;
    return;
  }
  const reply = await send({ type: "emailNotifications" });
  if (view !== emailView) return;
  const [line, label] = reply.ok ? emailLine(reply.data) : ["Couldn't check your email notifications.", ""];
  $("email-state").textContent = label && !emailUrl && label !== TURN_ON ? `${line} ${label} in HireLoop's Settings > Notifications.` : line;
  $("email-open").textContent = label;
  $("email-open").hidden = !label || (!emailUrl && label !== TURN_ON);
}

function refreshSettings() {
  if (!document.hidden && !$("ready").hidden && !$("home").hidden) {
    return Promise.all([drawEmail(true), drawAccounts(true)]);
  }
}

async function watchSettings() {
  await refreshSettings();
  setTimeout(watchSettings, SETTINGS_MS);
}

async function drawAccounts(ready) {
  if (ready && accountsSaving) return;
  const view = ++accountsView;
  const box = $("create-accounts");
  if (!ready) {
    $("account-settings").hidden = true;
    return;
  }
  const reply = await send({ type: "accountChoice" });
  if (view !== accountsView) return;
  const known = reply.ok && typeof reply.data === "boolean";
  $("account-settings").hidden = !known;
  box.disabled = !known;
  box.checked = known && reply.data;
}

$("create-accounts").addEventListener("change", async () => {
  const view = ++accountsView;
  const box = $("create-accounts");
  const on = box.checked;
  box.disabled = true;
  accountsSaving = true;
  const reply = await send({ type: "setAccountChoice", on });
  accountsSaving = false;
  if (view !== accountsView) return;
  box.checked = reply.ok ? reply.data === true : !on;
  box.disabled = false;
  say(reply.ok ? "" : reply.error, !reply.ok);
});

$("email-open").addEventListener("click", async () => {
  const button = $("email-open");
  if (button.textContent === CONNECT) return chrome.windows.create({ url: emailUrl, type: "popup", width: 560, height: 760 });
  if (button.textContent !== TURN_ON) return chrome.tabs.create({ url: emailUrl });
  button.disabled = true;
  const reply = await send({ type: "turnOnEmails" });
  say(reply.ok ? "" : reply.error, !reply.ok);
  await refreshSettings();
  button.disabled = false;
});

async function copyPrompt(text, app) {
  try {
    await navigator.clipboard.writeText(text);
    say(`Copied. Now paste it into ${app}.`);
  } catch {
    say("Chrome did not copy it. Press Copy Prompt again.", true);
  }
}

$("claude-copy").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    if (claudeText) {
      const now = await send({ type: "claudeToken" });
      if (!now.ok) return say(now.error, true);
      if (Date.parse(now.data.expires_at) !== claudeExpires) claudeText = "";
    }
    if (!claudeText) {
      const reply = await send({ type: "claudeNewToken" });
      if ($("ready").hidden) return;
      if (!reply.ok) return say(reply.error, true);
      claudeText = claudePrompt(reply.data.mcp_url, reply.data.token);
      claudeExpires = Date.parse(reply.data.expires_at);
      drawClaude({ has_token: true, expires_at: reply.data.expires_at });
    }
    await copyPrompt(claudeText, "Claude");
  });
});

$("chatgpt-copy").addEventListener("click", () => copyPrompt(chatgptPrompt(mcpUrl), "ChatGPT"));

$("claude-revoke").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const reply = await send({ type: "claudeRevokeToken" });
    if (!reply.ok) return say(reply.error, true);
    claudeText = "";
    drawClaude({ has_token: false });
    say("Revoked. Claude can no longer reach your HireLoop with that prompt.");
  });
});

async function copy(text, select) {
  try {
    await navigator.clipboard.writeText(text);
    say("Copied.");
  } catch {
    select();
    say("Press Ctrl+C (or Cmd+C) to copy.");
  }
}

const CODE_STATUS_MS = 2 * 60 * 1000;
const NO_CODE = {
  none: "No verification code in the last 15 minutes.",
  several: "More than one code came. Open Gmail to pick the right one.",
};
let codeTab = null;
let codeView = 0;
let codeTimer = null;
let codeLink = null;

function showCode(line = "", code = "", link = null) {
  codeLink = link;
  $("code-line").textContent = line;
  $("code-value").textContent = code;
  $("copy-code").hidden = !code;
  $("link-host").textContent = link ? `Opens ${new URL(link).hostname}` : "";
  $("open-link").hidden = !link;
}

async function drawCodeStatus() {
  const view = codeView;
  const reply = await send({ type: "codeStatusOf", tabId: codeTab });
  if (view !== codeView) return;
  const { state, sender, at } = reply.data || {};
  const left = at + CODE_STATUS_MS - Date.now();
  const line = !(left > 0) ? "" : state === "waiting" ? "Waiting for the code from Gmail" : state === "retrying" ? "Still looking for your code"
    : state === "filled" || state === "verified" ? `Filled the code from ${sender || "Gmail"}` : "";
  $("code-status").textContent = line;
  clearTimeout(codeTimer);
  if (!line) return;
  if (!["waiting", "retrying"].includes(state) || !($("code-value").textContent || codeLink)) showCode();
  codeTimer = setTimeout(drawCodeStatus, left);
}

function resetCode(tabId) {
  codeTab = tabId;
  codeView += 1;
  $("code-status").textContent = "";
  showCode();
  if (tabId !== null) drawCodeStatus();
}

$("check-code").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    say("");
    showCode();
    const view = codeView;
    const reply = await send({ type: "codeCheckNow", tabId: codeTab });
    if (view !== codeView) return;
    if (reply.status === 409) return say("Turn on Fill Verification Codes From Gmail in HireLoop's Settings, under Notifications.", true);
    if (!reply.ok) return say(reply.error, true);
    const { filled, code, sender, reason, link } = reply.data;
    if (filled) showCode(`Filled the code from ${sender}`);
    else if (code) showCode(`Code from ${sender}:`, code);
    else if (link) showCode(`Here's the email from ${sender}.`, "", link);
    else showCode(NO_CODE[reason] || NO_CODE.none);
  });
});

$("open-link").addEventListener("click", (event) => {
  busy(event.currentTarget, async () => {
    const reply = await send({ type: "codeLinkOpen", tabId: codeTab, link: codeLink });
    if (!reply.ok) say(reply.error, true);
  });
});

$("copy-code").addEventListener("click", () => copy($("code-value").textContent, () => getSelection().selectAllChildren($("code-value"))));

const framed = window.top !== window;
const showReviews = sidebar({ framed, say, send, fill: fillTab, allow: requestAccess, resetPage(tabId) { say(""); resetCode(tabId); } });
window.addEventListener("focus", refreshSettings);
document.addEventListener("visibilitychange", refreshSettings);
$("settings").addEventListener("click", refreshSettings);
setTimeout(watchSettings, SETTINGS_MS);

const CHOICES = {
  "answer-on-fill": "answerOnFill", "overwrite-site": "overwriteSite", "tick-agreements": "tickAgreements",
};
chrome.storage.local.get([...Object.values(CHOICES), "appearance"]).then((kept) => {
  for (const [id, name] of Object.entries(CHOICES)) $(id).checked = kept[name] !== false;
  $("appearance").value = ["light", "dark"].includes(kept.appearance) ? kept.appearance : "system";
});
for (const [id, name] of Object.entries(CHOICES)) {
  $(id).addEventListener("change", (event) => chrome.storage.local.set({ [name]: event.currentTarget.checked }));
}
$("appearance").addEventListener("change", (event) => chrome.storage.local.set({ appearance: event.currentTarget.value }));

let pageTab = null;
if (framed) {
  chrome.tabs.getCurrent().then((tab) => {
    pageTab = tab.id;
    $("fold").hidden = $("close-panel").hidden = false;
  });
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.email || changes.apiUrl)) refresh();
  if (area === "session" && changes.codeStatus?.newValue?.[codeTab]?.at !== changes.codeStatus?.oldValue?.[codeTab]?.at) drawCodeStatus();
  if (area === "session" && changes.accessToken?.newValue && !$("sign-in").hidden) refresh();
});
async function tellPage(message) {
  try {
    await chrome.tabs.sendMessage(pageTab, { type: "pagePanel", ...message }, { frameId: 0 });
  } catch {
    return;
  }
}
$("fold").addEventListener("click", (event) => tellPage({ open: false, keyboard: event.detail === 0 }));
$("close-panel").addEventListener("click", () => tellPage({ close: true }));
document.addEventListener("keydown", (event) => {
  if (!framed || event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
  tellPage({ open: false, keyboard: true, back: true });
});

async function togglePanel(windowId) {
  if (framed || (await chrome.tabs.getCurrent())) return;
  if ((await chrome.windows.getCurrent()).id === windowId) window.close();
}
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "togglePanel" && sender.id === chrome.runtime.id && !sender.tab) togglePanel(message.windowId);
});

chrome.storage.local.get("panelPlace").then(({ panelPlace }) => {
  $(panelPlace === "page" ? "place-page" : "place-side").checked = true;
});
$("panel-place").addEventListener("change", (event) => {
  const place = event.target.value;
  if (place === "side" && pageTab !== null) {
    chrome.sidePanel.setOptions({ path: "src/popup/popup.html", enabled: true });
    chrome.sidePanel.open({ tabId: pageTab }).catch(() => {});
  }
  chrome.storage.local.set({ panelPlace: place });
});

$("disconnect").addEventListener("click", forget);
$("change-server").addEventListener("click", changeServer);
$("change-server-home").addEventListener("click", changeServer);

refresh();
