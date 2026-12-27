export const FPS = 60;
export const LENGTH = 80;
export const BEAT = 0.5;

export const SCENES = [
  { id: "hook", from: 0, to: 8 },
  { id: "find", from: 8, to: 20 },
  { id: "tailor", from: 20, to: 36 },
  { id: "apply", from: 36, to: 56 },
  { id: "track", from: 56, to: 66 },
  { id: "yours", from: 66, to: 74 },
  { id: "end", from: 74, to: 80 },
];

export const FILL = { first: 43, step: 0.5, count: 9 };

export const SOUNDS = [
  ...[0, 0.5, 1, 1.5].map((t) => [t, "hit"]),
  [6, "suck"], [6.5, "boom"],
  [8, "boom"], [18.9, "click"],
  [20, "boom"], [21.9, "click"],
  ...[23.5, 23.75, 24, 24.25, 24.5].map((t) => [t, "tick"]),
  [25.2, "click"], [25.5, "suck"], [26.5, "boom"], [28.25, "tick"], [29.25, "tick"], [30.25, "tick"],
  [34, "chime"],
  [36, "boom"], [37.9, "click"],
  ...[38.5, 38.75, 39, 39.25].map((t) => [t, "hit"]),
  ...Array.from({ length: FILL.count }, (_, i) => [FILL.first + i * FILL.step, "tick"]),
  [48.4, "click"], [51, "boom"], [53.4, "click"], [53.5, "chime"],
  [56, "boom"], [59.25, "chime"], [63.5, "tick"], [64.5, "chime"],
  [66, "boom"], ...[69.5, 69.75, 70, 70.25, 70.5].map((t) => [t, "hit"]),
  [74, "boom"], [76, "chime"],
];
