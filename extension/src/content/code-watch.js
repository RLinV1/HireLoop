(function (root, factory) {
  const { submit, code, fill } = root.__jfh;
  const state = (root.__jfhCodeWatch = root.__jfhCodeWatch || { run: null, ended: false, open: false });
  const api = factory({ submit, code, fill, state });
  root.__jfh.codeWatch = api;
  if (!state.run && !state.ended) api.start();
})(globalThis, function (deps) {
  "use strict";

  const { submit, code, fill, state } = deps;

  const LOOK_EVERY_MS = 5000;
  const LOOK_FOR_MS = 2 * 60 * 1000;
  const SETTLE_MS = 250;
  const LAST_WORD_MS = 1000;
  const CHANGES = ["class", "style", "hidden", "disabled", "readonly", "open", "aria-disabled"];

  async function ask(message) {
    try {
      return (await chrome.runtime.sendMessage(message)) || { ok: false };
    } catch {
      return { ok: false };
    }
  }

  function stop() {
    state.ended = true;
    if (state.run) state.run.end();
  }

  async function start() {
    stop();
    state.ended = false;
    let box = null;
    let waiting = false;
    let nextLook = 0;
    let lastLook = 0;
    let lookTimer = null;
    let checkTimer = null;
    let endTimer = null;
    let observer = null;
    const run = { end, schedule };
    state.run = run;
    const live = () => state.run === run;

    function say(is, sender = "") {
      waiting = is === "waiting";
      ask({ type: "codeStatus", state: is, sender });
    }

    function quiet() {
      clearTimeout(lookTimer);
      clearTimeout(checkTimer);
      if (observer) observer.disconnect();
    }

    function end() {
      if (!live()) return;
      quiet();
      clearTimeout(endTimer);
      state.run = null;
      state.ended = true;
      if (waiting) say("none");
    }

    function schedule() {
      clearTimeout(lookTimer);
      if (box) lookTimer = setTimeout(look, Math.max(0, nextLook - Date.now()));
    }

    function check() {
      const before = box;
      box = code.find(document);
      if ([before, box].some((b) => b && submit.typed(b.els))) return end();
      if (!box) {
        clearTimeout(lookTimer);
        if (waiting) say("none");
      } else if (!before) {
        lastLook = lastLook || Date.now() + LOOK_FOR_MS;
        say("waiting");
        schedule();
      }
    }

    async function look() {
      check();
      if (!live() || !box) return;
      if (Date.now() >= lastLook) return end();
      if (state.open) return;
      state.open = true;
      nextLook = Date.now() + LOOK_EVERY_MS;
      const reply = await ask({ type: "codeLook" });
      state.open = false;
      if (!live()) {
        if (state.run) state.run.schedule();
        return;
      }
      const found = reply.ok && reply.data;
      if (!found || found.off) return end();
      check();
      if (!live() || !box) return;
      if (found.for_page === true && found.code) enter(found);
      else schedule();
    }

    function enter({ code: value, sender }) {
      quiet();
      if (!code.fill(box, value, fill.setText)) return end();
      say("filled", sender || "");
      lookTimer = setTimeout(() => verify(sender || "").finally(end), SETTLE_MS);
    }

    async function verify(sender) {
      if (submit.verifyBlocked(document, box)) return;
      const reply = await ask({ type: "codePress" });
      if (!live() || !reply.ok || reply.data !== "" || !box.els.every((el) => el.isConnected)) return;
      if (submit.pressVerify(document, box)) say("verified", sender);
    }

    const reply = await ask({ type: "codePending" });
    if (!live()) return;
    const left = reply.ok && reply.data ? reply.data.until - Date.now() - LAST_WORD_MS : 0;
    if (!(left > 0)) {
      state.run = null;
      return;
    }
    endTimer = setTimeout(end, left);
    observer = new MutationObserver(() => {
      if (checkTimer !== null) return;
      checkTimer = setTimeout(() => {
        checkTimer = null;
        check();
      }, SETTLE_MS);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: CHANGES });
    check();
  }

  return { start, stop };
});
