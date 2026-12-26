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
  const step = document.querySelector("h1")?.textContent.trim().slice(0, 60) ?? "";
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

export async function explore(page, address, { budget }) {
  const started = Date.now();
  const seen = new Set();
  const at = new URL(page.url()).pathname;
  const pressed = [];
  let stuck = 0;
  while (Date.now() - started < budget && stuck < 3) {
    if (new URL(page.url()).pathname !== at) await page.goto(address, { waitUntil: "load" });
    const controls = await page.evaluate(findControls).catch(() => []);
    const next = controls.find(
      (one) => !seen.has(one.key) && !one.file && !LEAVE_ALONE.test(one.label),
    );
    if (!next) {
      stuck += 1;
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);
      continue;
    }
    stuck = 0;
    seen.add(next.key);
    pressed.push(next.label || next.key);
    const control = page.locator(`[data-pressed-at="${next.at}"]`).first();
    try {
      if (next.select) await control.selectOption({ index: 1 }, { timeout: 1000 });
      else if (next.text) await control.fill(VALUES[next.type] ?? "Python", { timeout: 1000 });
      else await control.click({ timeout: 1000 });
    } catch (error) {
      if (
        !/Timeout|detached|not (attached|visible|enabled|editable)|Malformed|Execution context/i.test(
          String(error),
        )
      )
        throw error;
    }
    await page.waitForTimeout(120);
  }
  mkdirSync("coverage", { recursive: true });
  const seconds = Math.round((Date.now() - started) / 1000);
  appendFileSync(
    "coverage/pressed.txt",
    `${address} ${seconds}s ${stuck < 3 ? "out of time" : "done"} ${pressed.length}: ${pressed.join(" | ").replace(/\s+/g, " ")}\n`,
  );
  return pressed;
}
