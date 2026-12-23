// Where the window opens: where it was last, unless that place is no longer
// on any screen (a monitor unplugged since), when the system places it.

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** True when at least `min` pixels of the window's top strip (where it is grabbed) are on one of the screens. */
export function reachable(bounds: Rect, screens: Rect[], min = 80): boolean {
  const top = { x: bounds.x, y: bounds.y, width: bounds.width, height: 40 };
  return screens.some((s) => {
    const w = Math.min(top.x + top.width, s.x + s.width) - Math.max(top.x, s.x);
    const h = Math.min(top.y + top.height, s.y + s.height) - Math.max(top.y, s.y);
    return w >= min && h >= 20;
  });
}
