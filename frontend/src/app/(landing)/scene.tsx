"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

import { useLoopsHeld } from "./hooks";

/**
 * A small looping scene on the home page's sections (2026-12-13, the user's
 * ask: "make each piece interactive when users scroll down", "just like a
 * thing that runs a loop"). Its pieces carry `.sc` classes from landing.css,
 * plain CSS keyframes on transform, opacity and clip-path, so a frame costs
 * no script. The box marks itself `data-scene` "play" while it is on screen
 * and the tab is visible, "rest" otherwise: a loop waits at its first frame
 * until the reader scrolls to it, starts there, and holds wherever it is
 * once it leaves. No attribute in the server's HTML and the first render,
 * and none of the loops with reduced motion, so the pieces then show their
 * finished frame, still. `loop` is the scene's length in seconds.
 */
export function Scene({
  loop,
  className,
  children,
}: {
  loop: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const [inView, setInView] = useState(false);
  const held = useLoopsHeld();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Well on screen before it starts, so the reader sees its first frame.
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "0px 0px -12% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("scene", className)}
      style={{ "--loop": `${loop}s` } as CSSProperties}
      data-scene={mounted ? (inView && !held ? "play" : "rest") : undefined}
    >
      {children}
    </div>
  );
}

const noSubscribe = () => () => {};
