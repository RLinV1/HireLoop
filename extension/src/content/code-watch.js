(function (root, factory) {
  const { submit, code, fill } = root.__jfh;
  const state = (root.__jfhCodeWatch = root.__jfhCodeWatch || { run: null });
  const api = factory({ submit, code, fill, state });
  root.__jfh.codeWatch = api;
  if (!state.run) api.start();
})(globalThis, function (deps) {
  "use strict";

  const { submit, code, fill, state } = deps;

  const LOOK_EVERY_MS = 5000;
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

  async function press(box, live = () => true) {
    if (submit.verifyBlocked(document, box)) return false;
    const reply = await ask({ type: "codePress", pins: code.isPins(box) });
    if (!live() || !reply.ok || reply.data !== "" || !box.els.every((el) => el.isConnected)) return false;
    return submit.pressVerify(document, box);
  }

  function pressFilled(box) {
    return new Promise((done) => setTimeout(() => done(press(box)), SETTLE_MS));
  }

  function stop() {
    ask({ type: "codeClose" });
    if (state.run) state.run.end();
  }

  async function start() {
    if (state.run) state.run.end();
    let box = null;
    let waiting = "";
    let looking = false;
    let lookTimer = null;
    let checkTimer = null;
    let endTimer = null;
    let observer = null;
    const run = { end };
    state.run = run;
    const live = () => state.run === run;

    function say(is, sender = "") {
      waiting = is === "waiting" || is === "retrying" ? is : "";
      ask({ type: "codeStatus", state: is, sender });
    }

    function quiet() {
      clearTimeout(lookTimer);
      clearTimeout(checkTimer);
      if (observer) observer.disconnect();
      document.removeEventListener("input", noteTyping, true);
    }

    function end() {
      if (!live()) return;
      quiet();
      clearTimeout(endTimer);
      state.run = null;
      if (waiting) say("none");
    }

    function schedule(wait) {
      clearTimeout(lookTimer);
      lookTimer = setTimeout(look, Math.max(0, wait));
    }

    function noteTyping() {
      if (box && box.els.some(submit.typed)) stop();
    }

    function check() {
      const before = box;
      box = code.find(document);
      if ([before, box].some((b) => b && b.els.some(submit.typed))) return stop();
      if (!box) {
        clearTimeout(lookTimer);
        if (waiting) say("none");
      } else if (!before) {
        say("waiting");
        schedule(0);
      }
    }

    async function look() {
      check();
      if (!live() || !box || looking) return;
      looking = true;
      const next = Date.now() + LOOK_EVERY_MS;
      const reply = await ask({ type: "codeLook" });
      looking = false;
      if (!live()) return;
      const found = reply.ok && reply.data;
      if (!found || found.off) return end();
      check();
      if (!live() || !box) return;
      if (found.for_page === true && found.code) enter(found);
      else {
        const now = found.retry ? "retrying" : found.wait ? waiting : "waiting";
        if (now !== waiting) say(now);
        schedule(found.wait || next - Date.now());
      }
    }

    function enter({ code: value, sender }) {
      quiet();
      if (!code.fill(box, value, fill.setText)) return end();
      say("filled", sender || "");
      lookTimer = setTimeout(() => verify(sender || "").finally(end), SETTLE_MS);
    }

    async function verify(sender) {
      if (await press(box, live)) say("verified", sender);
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
    document.addEventListener("input", noteTyping, true);
    check();
  }

  return { start, stop, pressFilled };
});
