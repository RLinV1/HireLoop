"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Lean({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      el.style.setProperty("--lean", `rotateX(${3 - y * 8}deg) rotateY(${x * 16 - 8}deg)`);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) window.addEventListener("pointermove", move, { passive: true });
      else window.removeEventListener("pointermove", move);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);
  return (
    <div ref={ref} className="lean min-w-0">
      {children}
    </div>
  );
}
