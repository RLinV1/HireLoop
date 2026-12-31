(function () {
  "use strict";
  const ns = (globalThis.__jfh = globalThis.__jfh || {});
  if (ns.pagePanel) return;

  const HOST_ID = "jfh-page-panel-host";
  const PANEL_URL = chrome.runtime.getURL("src/popup/popup.html");
  const SVG = "http://www.w3.org/2000/svg";
  const CSS = `
    [hidden] { display: none !important; }
    iframe, button { position: fixed; right: 0; z-index: 2147483647; margin: 0; padding: 0; border: 0; }
    iframe { top: 0; width: min(380px, 100vw); height: 100%; background: #fff; color-scheme: light dark;
      box-shadow: -1px 0 0 #e7e9ee, -12px 0 32px -12px rgb(14 19 32 / .28); }
    button { top: 88px; width: 44px; height: 44px; display: grid; place-items: center; cursor: pointer;
      border-radius: 12px 0 0 12px; background: #4b3df5; box-shadow: -2px 3px 12px -3px rgb(14 19 32 / .45); }
    button:hover { background: #3a2de0; }
    button:focus-visible { outline: 2px solid #fff; outline-offset: -5px; box-shadow: 0 0 0 2px #4b3df5; }
    button.close { top: 78px; right: 32px; width: 24px; height: 24px; border-radius: 50%; background: #fff; color: #3f4757;
      font: 600 15px/1 system-ui, sans-serif; box-shadow: 0 0 0 1px #c9cdd6, 0 2px 6px -2px rgb(14 19 32 / .45); }
    button.close:hover { background: #eef0f4; color: #0e1320; }
    @media (prefers-color-scheme: dark) { iframe { background: #090a0f; box-shadow: -1px 0 0 #3a4152, -12px 0 32px -12px rgb(0 0 0 / .6); } }
    svg { width: 30px; height: 30px; display: block; }
    @media print { iframe, button { display: none; } }
  `;

  let host = null;
  let icon;
  let cross;
  let shadow;
  let frame = null;
  let watch = null;
  let before = null;

  const alive = () => Boolean(chrome.runtime?.id);

  function tell(state) {
    if (alive()) chrome.runtime.sendMessage({ type: "pagePanelState", ...state }).catch(() => {});
  }

  function shape(tag, attrs) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function remove() {
    clearInterval(watch);
    document.getElementById(HOST_ID)?.remove();
    host = frame = null;
  }

  function draw() {
    if (host?.isConnected) return;
    remove();
    host = document.createElement("div");
    host.id = HOST_ID;
    shadow = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = CSS;
    icon = document.createElement("button");
    icon.type = "button";
    icon.title = "Open HireLoop";
    icon.setAttribute("aria-label", "Open HireLoop");
    icon.addEventListener("click", (event) => {
      if (event.isTrusted) set(true);
    });
    const logo = shape("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" });
    logo.append(shape("path", { d: "M17 68C36 58 55 37 52 21C49.5 9 37 14 36.5 34L35 83C36 62 46 49 56 49C67 49 65 61 64 70C63.3 80 73 83 84 72", fill: "none", stroke: "#fff", "stroke-width": "8.5", "stroke-linecap": "round", "stroke-linejoin": "round" }));
    icon.append(logo);
    cross = document.createElement("button");
    cross.type = "button";
    cross.className = "close";
    cross.textContent = "×";
    cross.title = "Close on this tab. The HireLoop toolbar icon opens it again.";
    cross.setAttribute("aria-label", "Close HireLoop on this tab");
    cross.addEventListener("click", (event) => {
      if (event.isTrusted) close();
    });
    shadow.append(style, icon, cross);
    document.documentElement.append(host);
    watch = setInterval(() => {
      if (!alive()) remove();
    }, 1000);
  }

  function set(open, { focus = true, focusVisible = true, back = false } = {}) {
    if (!alive()) return remove();
    if (open && icon.hidden === false) {
      const at = document.activeElement;
      before = at && at !== document.body && at !== host ? at : null;
    }
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.title = "HireLoop";
      frame.allow = "clipboard-write";
      frame.src = PANEL_URL;
      shadow.append(frame);
    }
    if (frame) frame.hidden = !open;
    icon.hidden = cross.hidden = open;
    const to = open ? frame : back && before?.isConnected ? before : icon;
    if (focus) to.focus({ preventScroll: true, focusVisible });
    tell({ open });
  }

  function close() {
    remove();
    tell({ closed: true });
  }

  function show(open) {
    draw();
    if (open && !icon.hidden) set(true, { focus: false });
  }

  function toggle() {
    draw();
    set(!icon.hidden);
  }

  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (message?.type === "pagePanel" && host && message.open === false) set(false, { focusVisible: Boolean(message.keyboard), back: Boolean(message.back) });
    if (message?.type === "pagePanel" && host && message.close) close();
    if (message?.type === "pagePanelGone") remove();
    return false;
  });

  ns.pagePanel = { show, toggle };
})();
