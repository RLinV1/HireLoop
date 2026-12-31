// The window under the website: it shows only while there is no website to
// show, to ask for the server's address or say what went wrong. Text goes in
// as text, never as HTML.

import type { AppState, HireLoopBridge, WebStatus } from "../shared/ipc.ts";

declare global {
  interface Window {
    hireloop: HireLoopBridge;
  }
}

const bridge = window.hireloop;
const root = document.getElementById("root") as HTMLElement;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

function connectForm(state: AppState): HTMLElement {
  const address = h("input", {
    type: "text",
    inputmode: "url",
    id: "address",
    placeholder: "http://localhost:3000",
    autocomplete: "url",
    spellcheck: "false",
    required: "",
    "aria-describedby": "address-hint connect-error",
  });
  address.value = state.address ?? "";
  const error = h("div", { class: "error", role: "alert", id: "connect-error" }, state.status.message ?? "");
  const submit = h("button", { class: "btn", type: "submit" }, "Open HireLoop");
  const form = h(
    "form",
    { class: "connect" },
    h("img", { src: "icon.svg", width: "40", height: "40", alt: "" }),
    h("h1", {}, "Open your HireLoop"),
    h("label", { for: "address" }, "HireLoop address"),
    h("div", { class: "hint", id: "address-hint" }, "Where you open HireLoop in your browser."),
    address,
    error,
    h("div", { class: "actions" }, submit),
  );
  const saved = state.address;
  if (state.status.phase === "failed" && saved) {
    const again = h("button", { class: "btn quiet", type: "button", id: "try-again" }, "Try Again");
    again.addEventListener("click", () => {
      address.value = saved;
      form.requestSubmit();
    });
    submit.after(again);
  }
  if (!state.sessionKept) {
    form.append(
      h(
        "p",
        { class: "hint", id: "not-kept" },
        "This computer can't encrypt your sign-in, so you'll sign in again each time you open the app.",
      ),
    );
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    submit.disabled = true;
    const problem = await bridge.connect(address.value);
    submit.disabled = false;
    if (problem) error.textContent = problem;
  });
  queueMicrotask(() => address.focus());
  return form;
}

function draw(state: AppState) {
  const waiting = state.status.phase === "loading" || state.status.phase === "shown";
  root.replaceChildren(
    waiting ? h("div", { class: "loading", role: "status" }, "Opening HireLoop…") : connectForm(state),
  );
}

let state: AppState;

bridge.onStatus((status: WebStatus) => {
  if (!state) return;
  state = { ...state, status, address: status.address ?? state.address };
  draw(state);
});

void (async () => {
  state = await bridge.state();
  draw(state);
  bridge.ready();
})();
