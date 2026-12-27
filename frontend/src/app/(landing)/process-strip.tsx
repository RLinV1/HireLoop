"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { useLoopsHeld, useMediaQuery } from "./hooks";

export type ProcessStep = { name: string; line: string; ground: string; scene: ReactNode };

const STEP_MS = 5500;

export function ProcessStrip({ steps }: { steps: ProcessStep[] }) {
  const root = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [taken, setTaken] = useState(false);
  const [inView, setInView] = useState(false);
  const [resting, setResting] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useLoopsHeld();
  const run = inView && !taken && !resting && !held && reduced === false;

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
    const id = window.setTimeout(() => setActive((at) => (at + 1) % steps.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [run, active, steps.length]);

  return (
    <ol
      ref={root}
      className="process"
      onPointerEnter={(event) => event.pointerType === "mouse" && setResting(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setResting(false)}
      onFocus={() => setResting(true)}
      onBlur={() => setResting(false)}
    >
      {steps.map((step, i) => (
        <li
          key={step.name}
          data-shown={i === active && inView}
          data-open={i === active}
          style={{ "--ground": step.ground } as CSSProperties}
        >
          <h3>
            <button
              type="button"
              aria-expanded={i === active}
              onClick={() => {
                setTaken(true);
                setActive(i);
              }}
            >
              {step.name}
            </button>
          </h3>
          <div className="process-body" inert={i !== active}>
            <p>{step.line}</p>
            <div className="process-scene">{step.scene}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
