import { CheckIcon, FileTextIcon } from "@phosphor-icons/react/ssr";
import Image from "next/image";
import type { ReactNode } from "react";

import { EXTENSION_INSTALL_URL } from "@/lib/autofill-extension";
import { cn } from "@/lib/cn";

import { SecondaryButton } from "./buttons";
import { CONTAINER, TYPE } from "./layout-parts";
import { Scene } from "./scene";
import { at } from "./scene-at";

const POINTS = [
  {
    title: "Fills with one shortcut",
    body: "Press Alt+Shift+F. Your details and your resume go in, field by field.",
  },
  {
    title: "Submits for you",
    body: "Auto Apply opens the jobs you queue and submits each one-page form it can finish. You can turn this off.",
  },
  {
    title: "Leaves you the rest",
    body: "Missing answers and AI drafts wait for you to check. It never presses Sign In or solves a CAPTCHA.",
  },
];

export function ExtensionSection() {
  return (
    <section aria-labelledby="extension-title" className="py-14 sm:py-20">
      <div
        className={cn(
          CONTAINER,
          "grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14",
        )}
      >
        <div>
          <h2 id="extension-title" className={cn(TYPE.chapter, "text-ink")}>
            It fills the form. It&nbsp;submits&nbsp;for&nbsp;you.
          </h2>
          <p className="text-ink-muted mt-4 text-pretty">
            Press Alt+Shift+F and the HireLoop extension fills the page. Auto Apply submits each
            queued one-page form it can finish, and leaves the rest for you to check. You can turn
            this off.
          </p>
          <SecondaryButton href={EXTENSION_INSTALL_URL} className="mt-6">
            Add to Chrome
          </SecondaryButton>
        </div>
        <BrowserMock />
      </div>
    </section>
  );
}

export function ExtensionShowcase() {
  return (
    <>
      <div className="mx-auto max-w-2xl">
        <BrowserMock />
      </div>
      <ul className="mt-10 grid gap-6 sm:grid-cols-3 sm:gap-8">
        {POINTS.map(({ title, body }) => (
          <li key={title}>
            <h3 className={cn(TYPE.item, "text-ink")}>{title}</h3>
            <p className="text-ink-muted mt-2 text-pretty">{body}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

const FIELDS = [
  ["Name", "Alex Morgan"],
  ["Email", "alex@example.com"],
  ["School", "Northview University"],
  ["Resume", "Alex_Morgan.pdf"],
] as const;

const fillAt = (i: number) => 0.6 + i * 0.45;
const SENT_AT = fillAt(FIELDS.length) + 0.8;

function BrowserMock() {
  return (
    <Scene
      loop={8}
      className="text-ink bg-panel w-full overflow-hidden rounded-xl text-left shadow-[0_0_0_1px_var(--mk-hairline),0_20px_40px_-24px_rgb(15_23_42/0.35)]"
    >
      <div className="border-border-subtle bg-well flex items-center gap-1.5 border-b px-3 py-2">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="border-border text-ink-meta bg-panel ml-3 min-w-0 flex-1 truncate rounded-md border px-3 py-1 text-xs">
          job-boards.greenhouse.io/stripe/jobs
        </span>
        <kbd
          className="sc sc-press border-border text-ink-muted bg-panel rounded-md border px-2 py-1 font-mono text-[11px] font-semibold"
          style={at(0.1)}
        >
          Alt+Shift+F
        </kbd>
      </div>
      <div className="grid sm:grid-cols-[minmax(0,1fr)_13.5rem]">
        <div className="p-4 sm:p-5">
          <b className="text-base font-semibold">Software Engineer Intern</b>
          <p className="text-ink-meta text-xs">Stripe, San Francisco</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {FIELDS.map(([label, value], i) => (
              <div key={label} className="min-w-0">
                <p className="text-ink-muted mb-1 text-xs">{label}</p>
                <div
                  className="sc sc-fill border-positive/50 bg-positive-tint flex h-9 items-center rounded-lg border px-2.5 text-[13px]"
                  style={at(fillAt(i))}
                >
                  <span className="sc sc-type truncate" style={at(fillAt(i))}>
                    {value}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className="sc sc-press bg-ink text-panel rounded-lg px-3 py-2 text-[13px] font-semibold"
              style={at(SENT_AT)}
            >
              Submit Application
            </span>
            <span
              className="sc sc-pop text-positive-ink flex items-center gap-1.5 text-[13px] font-semibold"
              style={at(SENT_AT + 0.7)}
            >
              <CheckIcon weight="bold" className="size-4" />
              Submitted for you
            </span>
          </div>
        </div>
        <SidePanel />
      </div>
    </Scene>
  );
}

function SidePanel() {
  return (
    <div className="border-border-subtle bg-panel border-t p-3.5 text-xs sm:border-t-0 sm:border-l">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Image src="/hireloop-icon.svg" alt="" width={20} height={20} />
        HireLoop
        <span className="border-border ml-auto rounded-md border px-1.5 py-0.5 text-[11px] font-medium">
          Settings
        </span>
      </div>
      <p className="bg-brand mt-3 rounded-lg py-2 text-center text-[13px] font-semibold text-white">
        Fill again
      </p>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        <Count className="bg-positive-tint text-positive-ink" label="Filled">
          <span className="block h-[1.15em] overflow-hidden">
            <span className="sc sc-count flex [translate:0_-3.45em] flex-col">
              {FIELDS.map(([name], i) => (
                <span key={name} className="block h-[1.15em]">
                  {i + 1}
                </span>
              ))}
            </span>
          </span>
        </Count>
        <Count className="bg-danger-tint text-danger" label="Needs you">
          0
        </Count>
        <Count className="bg-brand-tint text-brand" label="Questions">
          0
        </Count>
      </div>
      <div className="border-border-subtle mt-3 border-t pt-3">
        <p className="flex items-center gap-1.5 font-medium">
          <FileTextIcon className="text-ink-meta size-4 flex-none" />
          <span className="truncate">Alex_Morgan.pdf</span>
        </p>
        <p className="text-positive-ink mt-1.5">
          <b className="text-base font-bold">86</b>
          <span className="text-ink">/100</span> Strong
        </p>
      </div>
    </div>
  );
}

function Count({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("rounded-lg px-1 py-1.5 text-center", className)}>
      <b className="block text-lg leading-[1.15] font-bold">{children}</b>
      <span className="text-ink-muted block text-[10px] font-medium whitespace-nowrap">
        {label}
      </span>
    </div>
  );
}
