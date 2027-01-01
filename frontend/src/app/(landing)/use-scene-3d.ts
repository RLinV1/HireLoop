import { useEffect, type RefObject } from "react";

import { useMediaQuery } from "./hooks";
import { frameBudget } from "./ring-shape";

export type Scene3D = {
  size: (width: number, height: number, pixelRatio: number) => void;
  draw: (seconds: number, leanX: number, leanY: number) => void;
  dispose: () => void;
};

const LEAN = 0.1;
const SHORTEST_FRAME_MS = 10;
const SAFARI_ENGINE = "Apple Computer, Inc.";

export function useScene3D(
  box: RefObject<HTMLElement | null>,
  surface: RefObject<HTMLElement | null>,
  load: (() => Promise<(canvas: HTMLCanvasElement) => Scene3D>) | null,
  tilted?: RefObject<HTMLElement | null>,
) {
  const moves = useMediaQuery("(prefers-reduced-motion: no-preference)");

  useEffect(() => {
    const stage = box.current;
    const holder = surface.current;
    const tilt = tilted?.current;
    if (!stage || !holder || !load || !moves) return;
    if (navigator.vendor === SAFARI_ENGINE) return;
    const canvas = document.createElement("canvas");
    holder.append(canvas);

    let scene: Scene3D | null = null;
    let gone = false;
    let still = false;
    let seen = false;
    let frame = 0;
    let last = 0;
    let seconds = 0;
    let detail = 1;
    let waiting = 0;
    let budget = frameBudget();
    const lean = { x: 0, y: 0 };
    const aim = { x: 0, y: 0, until: 0 };

    const size = () => {
      const width = holder.offsetWidth;
      const shown = holder.getBoundingClientRect().width / width || 1;
      const sharp = Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 2 : 1.5);
      scene?.size(width, holder.offsetHeight, sharp * Math.min(shown, 1) * detail);
    };
    const paint = () => {
      scene?.draw(seconds, lean.x, lean.y);
      if (tilt) tilt.style.transform = `rotateX(${lean.x}rad) rotateY(${lean.y}rad)`;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const flat = () => {
      stop();
      still = true;
      delete stage.dataset.live;
      tilt?.style.removeProperty("transform");
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 16;
      if (ms < SHORTEST_FRAME_MS) return;
      const step = Math.min(ms, 50);
      last = now;
      seconds += step / 1000;
      const drifts = now > aim.until;
      const toX = drifts ? Math.sin(seconds * 0.7) * LEAN * 0.45 + 0.03 : aim.x;
      const toY = drifts ? Math.sin(seconds * 0.5) * LEAN * 0.6 : aim.y;
      const ease = 1 - Math.exp(-step / 220);
      lean.x += (toX - lean.x) * ease;
      lean.y += (toY - lean.y) * ease;
      paint();
      const verdict = budget(ms);
      if (verdict === "lighter") {
        detail = 0.66;
        size();
      } else if (verdict === "still") {
        flat();
      }
    };
    const play = () => {
      const run = scene !== null && seen && !still && !document.hidden;
      if (!run) return stop();
      if (frame) return;
      last = 0;
      budget = frameBudget();
      frame = requestAnimationFrame(tick);
    };
    const start = async () => {
      const make = await load();
      if (gone) return;
      scene = make(canvas);
      size();
      paint();
      stage.dataset.live = "";
      play();
    };
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      aim.y = (event.clientX / window.innerWidth - 0.5) * 2 * LEAN;
      aim.x = (0.5 - event.clientY / window.innerHeight) * 1.4 * LEAN;
      aim.until = performance.now() + 2500;
    };
    const lost = (event: Event) => {
      event.preventDefault();
      flat();
    };
    const observer = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen && !waiting) {
        waiting = window.setTimeout(() => void start().catch(flat), 400);
      }
      play();
    });
    const resized = new ResizeObserver(size);
    observer.observe(stage);
    resized.observe(holder);
    window.addEventListener("pointermove", point, { passive: true });
    document.addEventListener("visibilitychange", play);
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      gone = true;
      window.clearTimeout(waiting);
      observer.disconnect();
      resized.disconnect();
      window.removeEventListener("pointermove", point);
      document.removeEventListener("visibilitychange", play);
      canvas.removeEventListener("webglcontextlost", lost);
      flat();
      scene?.dispose();
      canvas.remove();
    };
  }, [box, surface, load, moves, tilted]);
}
