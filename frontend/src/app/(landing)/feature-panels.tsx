"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import { Fit } from "./fit";
import { useLoopsHeld, useMediaQuery } from "./hooks";

export type FeaturePanel = {
  name: string;
  line: string;
  href: string;
  ground: string;
  visual: ReactNode;
};

const TURN_MS = 5500;
const PICKED_MS = 3000;

export function FeaturePanels({ panels }: { panels: FeaturePanel[] }) {
  const root = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [picks, setPicks] = useState(0);
  const [picked, setPicked] = useState(false);
  const [inView, setInView] = useState(false);
  const [focused, setFocused] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useLoopsHeld();
  const run = inView && !focused && !held && reduced === false;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(
      () => {
        setPicked(false);
        setActive((at) => (at + 1) % panels.length);
      },
      picked ? PICKED_MS : TURN_MS,
    );
    return () => window.clearTimeout(id);
  }, [run, active, picked, picks, panels.length]);

  return (
    <ol
      ref={root}
      className="panels"
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      {panels.map((panel, i) => (
        <li
          key={panel.name}
          data-open={i === active}
          style={{ "--ground": panel.ground } as CSSProperties}
        >
          <h3>
            <button
              type="button"
              aria-expanded={i === active}
              onClick={() => {
                setPicked(true);
                setPicks((count) => count + 1);
                setActive(i);
              }}
            >
              {panel.name}
            </button>
          </h3>
          <div className="panel-body" inert={i !== active}>
            <p>
              {panel.line}{" "}
              <Link
                href={panel.href}
                aria-label={`More about ${panel.name}`}
                className="font-semibold whitespace-nowrap underline underline-offset-4"
              >
                Learn more
              </Link>
            </p>
            <Visual
              shown={i === active && inView}
              play={i !== active || reduced !== false ? undefined : inView ? "run" : "wait"}
            >
              {panel.visual}
            </Visual>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Visual({
  shown,
  play,
  children,
}: {
  shown: boolean;
  play?: "run" | "wait";
  children: ReactNode;
}) {
  const box: RefObject<HTMLDivElement | null> = useRef(null);
  return (
    <div ref={box} data-shown={shown} data-play={play} className="panel-visual">
      <Fit box={box}>{children}</Fit>
    </div>
  );
}
