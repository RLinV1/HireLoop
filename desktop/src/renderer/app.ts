// The app window: sign-in, the top bar, the Swipe and Statistics screens,
// and the space the HireLoop tab's website view covers. Plain DOM; every
// string from the server goes in as text, never as HTML. It reaches the
// server only through `window.hireloop` (preload.ts).

import { DATE_POSTED_OPTIONS } from "../core/date-posted.ts";
import {
  EXPERIENCE_OPTIONS,
  filterCount,
  JOB_TYPE_OPTIONS,
  NO_FILTERS,
  PAY_OPTIONS,
  PAY_UNITS,
  payLabel,
  payUnits,
  SHORT_LIST,
  shownChoices,
  WORKPLACE_OPTIONS,
  withJobTypes,
  type DeckFilters,
  type FilterOption,
  type FilterOptions,
  type Pay,
} from "../core/deck-filters.ts";
import { companyLetter, jobFacts } from "../core/job-format.ts";
import { Stages, type JobCard } from "../core/models.ts";
import { computeStats, percent, type Stats } from "../core/stats.ts";
import { SwipeDeck, type DeckSource, type DeckState, type Swipe } from "../core/swipe-deck.ts";
import type { AppState, HireLoopBridge, Result, Tab, WebStatus } from "../shared/ipc.ts";

declare global {
  interface Window {
    hireloop: HireLoopBridge;
  }
}

const bridge = window.hireloop;
const root = document.getElementById("root") as HTMLElement;

let state: AppState;
let tab: Tab = "swipe";
let deck: SwipeDeck | null = null;
let unsubscribe: (() => void) | null = null;
let webStatus: WebStatus = { phase: "hidden", address: null };

// --- tiny DOM helpers ---

type Attrs = Record<string, string | boolean | number | ((e: Event) => void) | undefined>;
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Array<Node | string | null | false | undefined>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === "function") el.addEventListener(k.replace(/^on/, ""), v as EventListener);
    else if (k === "class") el.className = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== false && c !== undefined) el.append(c);
  return el;
}

function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.value;
  throw { status: r.status, message: r.message, network: r.network };
}

// --- start ---

bridge.onSignedOut(async () => {
  filterOptions = null;
  state = await bridge.state();
  render();
});
bridge.onWebStatus((s) => {
  webStatus = s;
  if (tab === "website") renderPage();
});
bridge.onGoTo((t) => {
  // Before the first state arrives, render() opens this tab.
  tab = t;
  if (state?.signedIn) select(t);
});
bridge.onSwipe((on) => {
  if (!state || state.swipe === on) return;
  state = { ...state, swipe: on };
  if (state.signedIn) render();
});

void (async () => {
  state = await bridge.state();
  render();
  bridge.ready();
})();

function render() {
  unsubscribe?.();
  unsubscribe = null;
  deck = null;
  root.replaceChildren();
  if (!state.signedIn) {
    sharedDeck = null;
    void bridge.showWebsite(false);
    root.append(signInScreen());
    return;
  }
  // Swipe is an experimental tab here: the website when it is off.
  if (tab === "swipe" && !state.swipe) tab = "website";
  root.append(topBar(), h("main", { class: "page", id: "page" }));
  select(tab);
}

// --- sign-in ---

function signInScreen(): HTMLElement {
  const address = h("input", {
    type: "url",
    id: "address",
    value: state.apiAddress ?? "",
    placeholder: "https://hireloop.example.com",
    autocomplete: "url",
    spellcheck: "false",
    required: true,
  });
  const email = h("input", { type: "email", id: "email", autocomplete: "username", required: true });
  const password = h("input", { type: "password", id: "password", autocomplete: "current-password", required: true });
  const error = h("div", { class: "error", role: "alert", id: "signin-error" });
  const submit = h("button", { class: "btn primary", type: "submit" }, "Sign in");
  const form = h(
    "form",
    {
      class: "signin",
      onsubmit: async (e: Event) => {
        e.preventDefault();
        error.textContent = "";
        submit.disabled = true;
        submit.textContent = "Signing in…";
        const r = await bridge.signIn(address.value, email.value, password.value);
        submit.disabled = false;
        submit.textContent = "Sign in";
        if (!r.ok) {
          error.textContent = r.message;
          return;
        }
        password.value = "";
        state = r.value;
        tab = state.swipe ? "swipe" : "website";
        render();
      },
    },
    h("img", { src: "icon.svg", width: 40, height: 40, alt: "" }),
    h("h1", {}, "Sign in to HireLoop"),
    h("p", {}, "Use your HireLoop server and your applicant account. The Chrome extension still does the applying."),
    h(
      "label",
      { for: "address" },
      "HireLoop API address",
      h(
        "div",
        { class: "hint" },
        "The same address the extension uses, such as http://localhost:8000 or your https:// address.",
      ),
    ),
    address,
    h("label", { for: "email" }, "Email"),
    email,
    h(
      "label",
      { for: "password" },
      "Password",
      h("div", { class: "hint" }, "Signed up with Google? Set a password in the web app first."),
    ),
    password,
    error,
    h("div", { class: "row" }, submit),
  );
  if (!state.sessionKept) {
    form.append(
      h(
        "div",
        { class: "note" },
        "This computer can't encrypt your session, so you'll sign in again each time you open the app.",
      ),
    );
  }
  queueMicrotask(() => (state.apiAddress ? email : address).focus());
  return form;
}

// --- top bar ---

function topBar(): HTMLElement {
  const tabs: Array<[Tab, string]> = [
    ["website", "HireLoop"],
    ...(state.swipe ? [["swipe", "Swipe"] as [Tab, string]] : []),
    ["stats", "Statistics"],
  ];
  return h(
    "header",
    { class: `top${state.platform === "darwin" ? " mac" : ""}` },
    h("div", { class: "brand" }, h("img", { src: "icon.svg", width: 24, height: 24, alt: "" }), "HireLoop"),
    h(
      "nav",
      { class: "tabs", role: "tablist" },
      ...tabs.map(([id, label]) =>
        h(
          "button",
          { class: "tab", role: "tab", id: `tab-${id}`, "aria-selected": "false", onclick: () => select(id) },
          label,
        ),
      ),
    ),
    h("div", { class: "spacer" }),
    h("span", { class: "who", title: state.email ?? "" }, state.email ?? ""),
    h(
      "button",
      {
        class: "link-button",
        id: "sign-out",
        onclick: async () => {
          state = await bridge.signOut();
          filterOptions = null;
          render();
        },
      },
      "Sign out",
    ),
  );
}

function select(next: Tab) {
  tab = next === "swipe" && !state.swipe ? "website" : next;
  next = tab;
  for (const b of root.querySelectorAll<HTMLButtonElement>(".tab")) {
    b.setAttribute("aria-selected", String(b.id === `tab-${next}`));
  }
  void bridge.showWebsite(next === "website").then((s) => {
    webStatus = s;
    if (tab === "website") renderPage();
  });
  renderPage();
}

function renderPage() {
  const page = document.getElementById("page");
  if (!page) return;
  unsubscribe?.();
  unsubscribe = null;
  page.replaceChildren();
  if (tab === "website") page.append(websitePage());
  else if (tab === "swipe") page.append(swipePage());
  else page.append(statsPage());
}

// --- HireLoop tab ---

function websitePage(): HTMLElement {
  if (webStatus.phase !== "failed") {
    return h("div", { class: "loading", id: "web-loading" }, "Opening your HireLoop website…");
  }
  const input = h("input", { type: "url", id: "web-address", value: webStatus.address ?? "", spellcheck: "false" });
  const error = h("div", { class: "error", role: "alert" });
  return h(
    "form",
    {
      class: "web-failed",
      onsubmit: async (e: Event) => {
        e.preventDefault();
        error.textContent = "";
        const r = await bridge.setWebAddress(input.value);
        if (!r.ok) error.textContent = r.message;
        else {
          webStatus = r.value;
          renderPage();
        }
      },
    },
    h("p", { id: "web-message" }, webStatus.message ?? "Couldn't open your HireLoop website."),
    h(
      "label",
      { for: "web-address" },
      "Website address",
      h("div", { class: "hint" }, "Where you open HireLoop in your browser, such as http://localhost:3000."),
    ),
    input,
    error,
    h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit" }, "Open")),
  );
}

// --- Swipe ---

const source: DeckSource = {
  matches: async () => unwrap(await bridge.matches(state.datePosted, state.filters)),
  queue: async (id) => unwrap(await bridge.queue(id)),
  dequeue: async (id) => void unwrap(await bridge.dequeue(id)),
  pass: async (id) => unwrap(await bridge.pass(id)),
  unpass: async (id) => void unwrap(await bridge.unpass(id)),
};

let sharedDeck: SwipeDeck | null = null;

function swipePage(): HTMLElement {
  if (!sharedDeck) {
    sharedDeck = new SwipeDeck(source);
    void sharedDeck.load();
  }
  deck = sharedDeck;
  const wrap = h("div", { class: "center", id: "swipe" });
  const chips = h(
    "div",
    { class: "chips", role: "group", "aria-label": "Date Posted" },
    ...DATE_POSTED_OPTIONS.map(([days, label]) =>
      h(
        "button",
        {
          class: "chip",
          "aria-pressed": String(state.datePosted === days),
          onclick: async () => {
            state.datePosted = state.datePosted === days ? null : days;
            await bridge.setDatePosted(state.datePosted);
            for (const c of chips.querySelectorAll(".chip")) {
              c.setAttribute("aria-pressed", String(c.textContent === label && state.datePosted === days));
            }
            await sharedDeck?.restart();
          },
        },
        label,
      ),
    ),
  );
  const panel = filtersPanel();
  const filtersButton = h(
    "button",
    {
      class: "chip",
      id: "filters-button",
      "aria-expanded": "false",
      onclick: () => {
        const open = panel.hidden;
        panel.hidden = !open;
        filtersButton.setAttribute("aria-expanded", String(open));
        if (open) panel.dispatchEvent(new Event("opened"));
      },
    },
    filtersLabel(),
  );
  chips.append(filtersButton);
  const body = h("div");
  announced = null;
  wrap.append(chips, panel, body, h("div", { class: "visually-hidden", id: "announce", "aria-live": "polite" }));
  unsubscribe = deck.subscribe((s) => drawDeck(body, s));
  return wrap;
}

function filtersLabel(): string {
  const n = filterCount(state.filters);
  return n ? `Filters (${n})` : "Filters";
}

/** What the server lists for Location, Role and Start Date: loaded when the panel first opens, dropped at sign-out. */
let filterOptions: FilterOptions | null = null;

/**
 * The Jobs page's filters: Location, Role, Workplace, Job Type, Experience,
 * Salary, Start Date and Sponsors Visas. Each change deals again.
 */
function filtersPanel(): HTMLElement {
  const panel = h("section", { class: "filters", id: "filters", hidden: true, "aria-label": "Filters" });
  const showAll = { places: false, roles: false };
  let loading = false;
  let loadError: string | null = null;
  let payUnit: Pay["per"] | null = state.filters.pay?.per ?? null;

  const apply = async (next: DeckFilters) => {
    state.filters = await bridge.setFilters(next);
    const button = document.getElementById("filters-button");
    if (button) button.textContent = filtersLabel();
    draw();
    await sharedDeck?.restart();
  };
  const toggled = (list: readonly string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const load = async () => {
    if (filterOptions || loading) return;
    loading = true;
    loadError = null;
    draw();
    const r = await bridge.filterOptions();
    loading = false;
    if (r.ok) filterOptions = r.value;
    else loadError = r.message;
    draw();
  };
  panel.addEventListener("opened", () => void load());

  const chip = (filter: string, pressed: boolean, label: string, onclick: () => void) =>
    h("button", { class: "chip", "data-filter": filter, "aria-pressed": String(pressed), onclick }, label);
  const group = (title: string, ...children: Array<Node | null>) =>
    h(
      "div",
      { class: "filter-group", role: "group", "aria-label": title },
      h("div", { class: "filter-title" }, title),
      ...children,
    );
  const fixed = (title: string, key: "workStyles" | "experience", options: ReadonlyArray<readonly [string, string]>) =>
    group(
      title,
      ...options.map(([value, label]) =>
        chip(
          `${key}:${value}`,
          state.filters[key].includes(value),
          label,
          () => void apply({ ...state.filters, [key]: toggled(state.filters[key], value) }),
        ),
      ),
    );
  /** Location, Role or Start Date: from the server, or a note while it loads or failed. */
  const listed = (title: string, key: "places" | "roles" | "startTerms", options: FilterOption[] | undefined) => {
    if (!options) {
      if (loadError) {
        return group(
          title,
          h("span", { class: "filter-note" }, loadError),
          h("button", { class: "link-button", "data-retry": key, onclick: () => void load() }, "Try again"),
        );
      }
      return group(title, h("span", { class: "filter-note" }, "Loading…"));
    }
    if (key === "startTerms" && options.length === 0) {
      return group(title, h("span", { class: "filter-note" }, "No start dates in the feed yet."));
    }
    const all = key === "startTerms" || showAll[key];
    const shown = shownChoices(options, state.filters[key], all ? null : SHORT_LIST);
    const more =
      !all && options.length > SHORT_LIST
        ? h(
            "button",
            {
              class: "link-button",
              "data-show-all": key,
              onclick: () => {
                showAll[key as "places" | "roles"] = true;
                draw();
              },
            },
            `Show all ${options.length}`,
          )
        : null;
    return group(
      title,
      ...shown.map((o) =>
        chip(
          `${key}:${o.value}`,
          state.filters[key].includes(o.value),
          o.label,
          () => void apply({ ...state.filters, [key]: toggled(state.filters[key], o.value) }),
        ),
      ),
      more,
    );
  };
  const salary = () => {
    const units = payUnits(state.filters.jobTypes);
    const unit = payUnit && units.includes(payUnit) ? payUnit : units[0];
    return group(
      "Salary",
      // Hourly or Yearly picks which presets show: one of two, so a radio pair.
      h(
        "span",
        { class: "units", role: "radiogroup", "aria-label": "Pay by" },
        ...PAY_UNITS.filter(([u]) => units.includes(u)).map(([u, label]) =>
          h(
            "button",
            {
              class: "chip",
              role: "radio",
              "data-filter": `payUnit:${u}`,
              "aria-checked": String(u === unit),
              onclick: () => {
                payUnit = u;
                draw();
              },
            },
            label,
          ),
        ),
      ),
      h("span", { class: "filter-gap" }),
      ...PAY_OPTIONS[unit].map((min) => {
        const pay: Pay = { min, per: unit };
        const on = state.filters.pay?.min === min && state.filters.pay.per === unit;
        return chip(
          `pay:${unit}:${min}`,
          on,
          payLabel(pay),
          () => void apply({ ...state.filters, pay: on ? null : pay }),
        );
      }),
    );
  };
  const draw = () => {
    panel.replaceChildren(
      listed("Location", "places", filterOptions?.places),
      listed("Role", "roles", filterOptions?.roles),
      fixed("Workplace", "workStyles", WORKPLACE_OPTIONS),
      group(
        "Job Type",
        ...JOB_TYPE_OPTIONS.map(([value, label]) =>
          chip(
            `jobTypes:${value}`,
            state.filters.jobTypes.includes(value),
            label,
            () => void apply(withJobTypes(state.filters, toggled(state.filters.jobTypes, value))),
          ),
        ),
      ),
      fixed("Experience", "experience", EXPERIENCE_OPTIONS),
      salary(),
      listed("Start Date", "startTerms", filterOptions?.seasons),
      group(
        "Visa",
        chip(
          "visa",
          state.filters.visa,
          "Sponsors Visas",
          () => void apply({ ...state.filters, visa: !state.filters.visa }),
        ),
      ),
    );
    if (filterCount(state.filters)) {
      panel.append(
        h(
          "button",
          { class: "link-button", id: "clear-filters", onclick: () => void apply(NO_FILTERS) },
          "Clear filters",
        ),
      );
    }
  };
  draw();
  return panel;
}

/** Says the new top card to a screen reader, once per card. */
let announced: string | null = null;
function announce(card: JobCard | undefined) {
  const live = document.getElementById("announce");
  if (!live || !card || card.id === announced) return;
  announced = card.id;
  live.textContent = `${card.title} at ${card.company}`;
}

function drawDeck(body: HTMLElement, s: DeckState) {
  body.replaceChildren();
  const top = s.cards[0];
  announce(top);
  if (!top) {
    if (s.loading) body.append(h("div", { class: "loading" }, "Finding your matches…"));
    else if (s.failed) {
      body.append(
        h(
          "div",
          { class: "empty" },
          h("p", { id: "deck-message" }, s.message ?? ""),
          h("button", { class: "btn", onclick: () => void deck?.restart() }, "Try again"),
        ),
      );
      return;
    } else {
      body.append(
        h(
          "div",
          { class: "empty", id: "deck-empty" },
          h(
            "p",
            {},
            state.datePosted || filterCount(state.filters)
              ? "No more matches with these filters."
              : "No more matches right now.",
          ),
          h("p", {}, "New jobs come in through the day. Check back later, or open the Jobs page in the HireLoop tab."),
        ),
      );
    }
  } else {
    const deckEl = h("div", { class: "deck" });
    if (s.cards[1]) deckEl.append(cardEl(s.cards[1], true));
    const front = cardEl(top, false);
    deckEl.append(front);
    makeDraggable(front);
    body.append(deckEl);
  }
  body.append(
    h(
      "div",
      { class: "actions" },
      h(
        "button",
        {
          class: "round no",
          id: "skip",
          title: "Skip (Left arrow)",
          "aria-label": "Skip",
          "aria-keyshortcuts": "ArrowLeft",
          disabled: !top,
          onclick: () => go("left"),
        },
        "✕",
      ),
      h(
        "button",
        {
          class: "round undo",
          id: "undo",
          title: "Undo (U)",
          "aria-label": "Undo",
          "aria-keyshortcuts": "U Backspace",
          disabled: !s.undo,
          onclick: () => void deck?.undo(),
        },
        "↶",
      ),
      h(
        "button",
        {
          class: "round yes",
          id: "queue",
          title: "Add to queue (Right arrow)",
          "aria-label": "Add to auto-apply queue",
          "aria-keyshortcuts": "ArrowRight",
          disabled: !top,
          onclick: () => go("right"),
        },
        "✓",
      ),
    ),
    h("div", { class: "keys" }, "Right arrow adds to your auto-apply queue · Left arrow skips · U undoes"),
    h("div", { class: "status", role: "status", id: "deck-status" }, s.cards[0] || !s.failed ? (s.message ?? "") : ""),
  );
  if (s.queuedCount > 0) {
    body.append(
      h(
        "div",
        { class: "queued", id: "queued" },
        `${s.queuedCount} added to your queue. The extension fills them when you start Auto Apply. `,
        h(
          "button",
          { class: "link-button", id: "open-auto-apply", onclick: () => void openAutoApply() },
          "Open Auto Apply in your browser",
        ),
      ),
    );
  }
}

async function openAutoApply() {
  const r = await bridge.openAutoApply();
  if (!r.ok) {
    const status = document.getElementById("deck-status");
    if (status) status.textContent = r.message;
  }
}

function cardEl(card: JobCard, under: boolean): HTMLElement {
  const facts = jobFacts(card);
  const highlights = (card.highlights ?? []).slice(0, 4);
  return h(
    "article",
    {
      class: `card${under ? " under" : ""}`,
      "data-job": card.id,
      "aria-hidden": under ? "true" : undefined,
      id: under ? undefined : "card",
    },
    h("div", { class: "stamp yes" }, "QUEUE"),
    h("div", { class: "stamp no" }, "SKIP"),
    typeof card.match === "number" ? h("div", { class: "match" }, `${Math.round(card.match)}% match`) : null,
    h("div", { class: "company-row" }, companyTile(card), h("div", { class: "company" }, card.company)),
    h("h2", {}, card.title),
    h("ul", { class: "facts" }, ...facts.map((f) => h("li", {}, f))),
    highlights.length
      ? h(
          "ul",
          { class: "highlights" },
          ...highlights.map((x) => h("li", { class: x.met === false ? "unmet" : "" }, x.text)),
        )
      : null,
    card.apply_url
      ? h(
          "button",
          { class: "link-button posting", onclick: () => void bridge.openPosting(card.apply_url ?? "") },
          "View the posting in your browser",
        )
      : null,
  );
}

/**
 * The company's tile: its first letter, replaced by its logo when the
 * user's own server has one (src/core/logos.ts). The letter is hidden from
 * screen readers (the name is next to it); the logo is named
 * "<company> logo", as on Android.
 */
function companyTile(card: JobCard): HTMLElement {
  const tile = h("div", { class: "logo", "aria-hidden": "true" }, companyLetter(card.company));
  const domain = card.company_domain;
  if (typeof domain === "string" && domain) {
    void bridge.logo(domain).then((src) => {
      if (!src || !tile.isConnected) return;
      const img = h("img", { alt: `${card.company} logo`, draggable: "false" });
      img.addEventListener(
        "load",
        () => {
          tile.replaceChildren(img);
          tile.removeAttribute("aria-hidden");
        },
        { once: true },
      );
      img.src = src;
    });
  }
  return tile;
}

/**
 * True while a card is flying off: a second press then waits for the next
 * card, so a double click or a quick second key never swipes a card the
 * applicant hasn't seen (a right swipe queues it for auto apply).
 */
let flying = false;

function go(direction: Swipe) {
  if (flying) return;
  flying = true;
  const front = document.getElementById("card");
  if (front) {
    front.style.transform = `translateX(${direction === "right" ? 600 : -600}px) rotate(${direction === "right" ? 18 : -18}deg)`;
  }
  setTimeout(
    () => {
      flying = false;
      void deck?.swipe(direction);
    },
    front ? 160 : 0,
  );
}

function makeDraggable(card: HTMLElement) {
  let startX = 0;
  let dx = 0;
  let dragging = false;
  const yes = card.querySelector<HTMLElement>(".stamp.yes");
  const no = card.querySelector<HTMLElement>(".stamp.no");
  card.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    dragging = true;
    startX = e.clientX;
    dx = 0;
    card.setPointerCapture(e.pointerId);
    card.classList.add("dragging");
  });
  card.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dx = e.clientX - startX;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    if (yes) yes.style.opacity = String(Math.max(0, Math.min(1, dx / 120)));
    if (no) no.style.opacity = String(Math.max(0, Math.min(1, -dx / 120)));
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    card.classList.remove("dragging");
    if (Math.abs(dx) > 120) go(dx > 0 ? "right" : "left");
    else {
      card.style.transform = "";
      if (yes) yes.style.opacity = "0";
      if (no) no.style.opacity = "0";
    }
  };
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", end);
}

document.addEventListener("keydown", (e) => {
  // A held key repeats: only the first press swipes, so holding an arrow never empties the deck.
  if (tab !== "swipe" || !deck || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  // Keys typed into a field, or that move a list box, are the field's.
  if (t.closest("input, textarea, select, [contenteditable]")) return;
  if (e.key === "ArrowRight" && deck.state.cards[0]) {
    e.preventDefault();
    go("right");
  } else if (e.key === "ArrowLeft" && deck.state.cards[0]) {
    e.preventDefault();
    go("left");
  } else if (e.key.toLowerCase() === "u" || e.key === "Backspace") {
    e.preventDefault();
    void deck.undo();
  }
});

// --- Statistics ---

/** The rows of "Where every application stands": a saved job counts as In progress, as in the web app's Tracker. */
const STAGE_ROWS: Array<[string, string, (s: Stats, by: Map<string, number>) => number]> = [
  [Stages.QUEUED, "In the queue", (s) => s.queued],
  [Stages.NEEDS_YOU, "Needs you", (s) => s.needsYou],
  [Stages.IN_PROGRESS, "In progress", (s) => s.inProgress],
  [Stages.APPLIED, "Applied", (_s, by) => by.get(Stages.APPLIED) ?? 0],
  [Stages.INTERVIEWING, "Interviewing", (s) => s.interviewing],
  [Stages.OFFER, "Offer", (s) => s.offers],
  [Stages.REJECTED, "Rejected", (s) => s.rejected],
  [Stages.SKIPPED, "Skipped", (s) => s.skipped],
];

function statsPage(): HTMLElement {
  const wrap = h("div", { class: "stats", id: "stats" });
  const body = h("div", {}, h("div", { class: "loading" }, "Counting your applications…"));
  const refresh = h("button", { class: "btn", onclick: () => void load() }, "Refresh");
  wrap.append(h("header", {}, h("h1", {}, "Statistics"), refresh), body);
  const load = async () => {
    refresh.disabled = true;
    const r = await bridge.applications();
    refresh.disabled = false;
    body.replaceChildren();
    if (!r.ok) {
      body.append(h("div", { class: "empty", id: "stats-error" }, r.message));
      return;
    }
    const s = computeStats(r.value);
    const by = new Map(r.value.reduce((m, a) => m.set(a.stage, (m.get(a.stage) ?? 0) + 1), new Map<string, number>()));
    const tile = (id: string, value: string | number, label: string) =>
      h(
        "div",
        { class: "tile", id: `tile-${id}` },
        h("div", { class: "value" }, String(value)),
        h("div", { class: "label" }, label),
      );
    const max = Math.max(1, ...s.weeks.map((w) => w.applied));
    body.append(
      h(
        "div",
        { class: "tiles" },
        tile("applied", s.applied, "Applied"),
        tile("week", s.appliedLast7Days, "Applied in the last 7 days"),
        tile("queued", s.queued, "In the queue"),
        tile("needs-you", s.needsYou, "Need you"),
        tile("response", percent(s.responseRate), "Heard back"),
        tile("interview", percent(s.interviewRate), "Reached an interview"),
      ),
      h(
        "section",
        { class: "panel" },
        h("h2", {}, "Applications per week"),
        h(
          "div",
          { class: "bars" },
          ...s.weeks.map((w) =>
            h(
              "div",
              { class: "bar", title: `Week of ${w.start}: ${w.applied}` },
              h("div", { class: "n" }, String(w.applied)),
              bar((w.applied / max) * 100),
              h("div", { class: "w" }, shortDay(w.start)),
            ),
          ),
        ),
      ),
      h(
        "section",
        { class: "panel" },
        h("h2", {}, "Where every application stands"),
        h(
          "div",
          { class: "stages" },
          ...STAGE_ROWS.flatMap(([stage, label, count]) => [
            h("div", { class: "s" }, label),
            h("div", { id: `stage-${stage}` }, String(count(s, by))),
          ]),
        ),
      ),
    );
  };
  void load();
  return wrap;
}

/** Set through the style object: the window's CSP allows no style attributes. */
function bar(heightPercent: number): HTMLElement {
  const el = h("div", { class: "fill" });
  el.style.height = `${heightPercent}%`;
  return el;
}

function shortDay(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
}
