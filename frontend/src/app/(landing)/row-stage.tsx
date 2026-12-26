"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { Fit } from "./fit";
import { useLoopsHeld } from "./hooks";
import { StudioBox, TYPE } from "./layout-parts";

export type StageRow = { title: string; body: string; icon: ReactNode; visual: ReactNode };

const TURN_MS = 6000;

export function RowStage({
  heading,
  rows,
  ground,
  accent,
  flip,
}: {
  heading: ReactNode;
  rows: StageRow[];
  ground: string;
  accent: string;
  flip?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const [active, setActive] = useState(0);
  const [taken, setTaken] = useState(false);
  const [inView, setInView] = useState(false);
  const [resting, setResting] = useState(false);
  const held = useLoopsHeld();
  const playing = !taken && inView && !held && !resting;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className="grid gap-y-8 lg:grid-cols-2 lg:items-center lg:gap-x-16">
      <div
        className={cn(
          "contents lg:flex lg:flex-col lg:justify-between lg:gap-8 lg:self-stretch",
          flip && "lg:order-2",
        )}
      >
        <div className="order-1">{heading}</div>
        <ol
          className="order-3 flex flex-col lg:min-h-[23rem] lg:justify-end"
          onPointerEnter={(event) => event.pointerType === "mouse" && setResting(true)}
          onPointerLeave={(event) => event.pointerType === "mouse" && setResting(false)}
          onFocus={() => setResting(true)}
          onBlur={() => setResting(false)}
        >
          {rows.map((row, i) => {
            const open = i === active;
            return (
              <li key={row.title} className="relative border-b border-slate-900/10 first:border-t">
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${id}-${i}`}
                    onClick={() => {
                      setTaken(true);
                      setActive(i);
                    }}
                    className={cn(
                      TYPE.item,
                      "flex w-full items-center gap-3 py-4 text-left transition-colors",
                      open ? "text-ink" : "text-ink-meta hover:text-ink",
                    )}
                  >
                    <span aria-hidden="true" className="shrink-0 [&>svg]:size-5">
                      {row.icon}
                    </span>
                    {row.title}
                  </button>
                </h3>
                <div
                  id={`${id}-${i}`}
                  inert={!open}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                    open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="text-ink-meta pb-5 pl-8 text-pretty">{row.body}</p>
                  </div>
                </div>
                {open && (
                  <span
                    key={active}
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-0 -bottom-px h-0.5 origin-left",
                      !taken && "row-fill",
                    )}
                    style={{
                      background: accent,
                      animationDuration: `${TURN_MS}ms`,
                      animationPlayState: playing ? "running" : "paused",
                    }}
                    onAnimationEnd={() => setActive((at) => (at + 1) % rows.length)}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <StudioBox
        ground={ground}
        className={cn("order-2 aspect-[4/3] w-full lg:aspect-square", flip && "lg:order-1")}
      >
        {rows.map((row, i) => (
          <Layer key={row.title} shown={i === active} play={inView}>
            {row.visual}
          </Layer>
        ))}
      </StudioBox>
    </div>
  );
}

function Layer({ shown, play, children }: { shown: boolean; play: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={box}
      data-shown={shown && play}
      className={cn(
        "absolute inset-0 flex items-center justify-center p-5 transition-opacity duration-500 ease-out motion-reduce:transition-none sm:p-8",
        shown ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      <Fit box={box}>{children}</Fit>
    </div>
  );
}
