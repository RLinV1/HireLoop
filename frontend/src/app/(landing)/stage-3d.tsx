"use client";

import { useCallback, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { useScene3D } from "./use-scene-3d";

export function Stage3D({
  name,
  className,
  children,
}: {
  name: "server" | "halo" | "silk";
  className?: string;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const scene = useCallback(async () => {
    const { haloScene, serverScene, silkScene } = await import("./scenes-3d");
    return { server: serverScene, halo: haloScene, silk: silkScene }[name];
  }, [name]);
  useScene3D(box, surface, scene);
  return (
    <div ref={box} aria-hidden="true" className={cn("stage-3d relative", className)}>
      <div className="stage-3d-flat">{children}</div>
      <div ref={surface} className="stage-3d-live" />
    </div>
  );
}
