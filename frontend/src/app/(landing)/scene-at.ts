import type { CSSProperties } from "react";

/**
 * A scene piece's start in its loop, in seconds: `style={at(1.2)}` sets the
 * `--at` that landing.css's `.sc` rules read (scene.tsx). Its own file, not
 * scene.tsx, since server components call it and scene.tsx is a client one.
 */
export function at(seconds: number): CSSProperties {
  return { "--at": `${seconds}s` } as CSSProperties;
}
