import { appendFileSync, mkdirSync } from "node:fs";

const LEAVE_ALONE = /sign out|log out|delete (my )?account/i;

const VALUES = {
  email: "someone@example.com",
  number: "3",
  date: "2026-01-15",
  month: "2026-01",
  time: "10:30",
  url: "https://example.com/riley",
  tel: "6315550100",
};

function findControls() {
  for (const old of document.querySelectorAll("[data-pressed-at]"))
    old.removeAttribute("data-pressed-at");
  const shown = (element) => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.height > 0 &&
      getComputedStyle(element).visibility !== "hidden" &&
      !element.closest("[inert]")
    );
  };
  const layers = [
    ...document.querySelectorAll("[role=dialog],[role=alertdialog],[role=menu],[role=listbox]"),
  ].filter(shown);
  const layer = layers.at(-1);
  const wanted =
    "button,input,textarea,select,summary,[contenteditable]:not([contenteditable=false]),[role=tab],[role=switch],[role=checkbox],[role=radio],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=combobox],[role=button]";
  const heading =
    layer?.getAttribute("aria-label") ?? layer?.querySelector("h1,h2,h3")?.textContent ?? "";
  const title = document.querySelector("h1")?.textContent.trim().slice(0, 60) ?? "";
  const step = title + location.search;
  return [...(layer ?? document).querySelectorAll(wanted)]
    .filter((one) => shown(one) && !one.disabled && one.getAttribute("aria-disabled") !== "true")
    .map((one, at) => {
      one.setAttribute("data-pressed-at", String(at));
      const name =
        one.getAttribute("aria-label") ||
        one.innerText ||
        one.placeholder ||
        one.name ||
        one.id ||
        "";
      const role = one.getAttribute("role") ?? one.type ?? "";
      const label = name.trim().slice(0, 60);
      return {
        at,
        label,
        type: one.type ?? "",
        text: one.matches(
          "textarea,[contenteditable]:not([contenteditable=false]),input:not([type=checkbox],[type=radio],[type=file],[type=submit],[type=button],[type=range],[type=color])",
        ),
        file: one.type === "file",
        select: one.tagName === "SELECT",
        key: [
          layer ? `in ${heading.trim().slice(0, 40)}` : `on ${step}`,
          one.tagName,
          role,
          label,
        ].join("|"),
      };
    });
}

const LAST = /^(back|close|cancel|done|skip|hide|decide later|not sure yet|keep|finish|clear)/i;
const SHELL = /^(notifications|.*account menu|profile|open menu|close menu|.*sidebar)$/i;

const ORDERS = [
  (all) => all,
  (all) => all.toReversed(),
  (all, turn) => all.map((_, at) => all[(at * 7 + turn * 3) % all.length]),
];

async function press(page, next, pass) {
  const control = page.locator(`[data-pressed-at="${next.at}"]`).first();
  if (next.select) return control.selectOption({ index: 1 + pass }, { timeout: 1000 });
  if (!next.text) return control.click({ timeout: 1000 });
  await control.fill(VALUES[next.type] ?? ["Python", "Riley", "Data Engineer"][pass], {
    timeout: 1000,
  });
  if (pass === 1) await control.press("Enter", { timeout: 1000 });
}

export async function explore(page, address, { budget, shell = false }) {
  const started = Date.now();
  const at = new URL(page.url()).pathname;
  const pressed = [];
  for (const [pass, order] of ORDERS.entries()) {
    const seen = new Set();
    let stuck = 0;
    if (pass > 0) await page.goto(address, { waitUntil: "load" }).catch(() => {});
    while (Date.now() - started < (budget * (pass + 1)) / ORDERS.length && stuck < 3) {
      if (new URL(page.url()).pathname !== at)
        await page.goto(address, { waitUntil: "load" }).catch(() => {});
      const controls = await page.evaluate(findControls).catch(() => []);
      const left = controls.filter(
        (one) =>
          !seen.has(one.key) &&
          !one.file &&
          !LEAVE_ALONE.test(one.label) &&
          (shell || !SHELL.test(one.label)),
      );
      const first = left.filter((one) => !LAST.test(one.label));
      const next = order(first.length > 0 ? first : left, pressed.length)[0];
      if (!next) {
        stuck += 1;
        await page.keyboard.press("Escape");
        await page.waitForTimeout(150);
        continue;
      }
      stuck = 0;
      seen.add(next.key);
      pressed.push(next.label || next.key);
      await press(page, next, pass).catch((error) => {
        if (
          !/Timeout|detached|not (attached|visible|enabled|editable)|Malformed|Execution context|did not find/i.test(
            String(error),
          )
        )
          throw error;
      });
      await page.waitForTimeout(120);
    }
    pressed.push("//");
  }
  mkdirSync("coverage", { recursive: true });
  const seconds = Math.round((Date.now() - started) / 1000);
  appendFileSync(
    "coverage/pressed.txt",
    `${address} ${seconds}s ${pressed.length}: ${pressed.join(" | ").replace(/\s+/g, " ")}\n`,
  );
  return pressed;
}
