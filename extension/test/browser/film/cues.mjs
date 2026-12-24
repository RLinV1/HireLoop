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
  ...[2.5, 3.5, 4.5, 5.5].map((t) => [t, "whoosh"]),
  [6, "suck"], [6.5, "boom"], [7.75, "whoosh"],
  [8, "boom"], [11.75, "whoosh"], [14.75, "whoosh"], [18.9, "click"], [19.75, "whoosh"],
  [20, "boom"], [21.9, "click"], [22.25, "whoosh"],
  ...[23.5, 23.75, 24, 24.25, 24.5].map((t) => [t, "tick"]),
  [25.2, "click"], [25.5, "suck"], [26.5, "boom"], [28.25, "tick"], [29.25, "tick"], [30.25, "tick"],
  [31.75, "whoosh"], [34, "chime"], [35.75, "whoosh"],
  [36, "boom"], [37.9, "click"], [38.25, "whoosh"],
  ...[38.5, 38.75, 39, 39.25].map((t) => [t, "hit"]),
  [41.75, "whoosh"],
  ...Array.from({ length: FILL.count }, (_, i) => [FILL.first + i * FILL.step, "tick"]),
  [47.75, "whoosh"], [48.4, "click"], [51, "boom"], [53.4, "click"], [53.5, "chime"], [55.75, "whoosh"],
  [56, "boom"], [58.5, "whoosh"], [59.25, "chime"], [62, "whoosh"], [63.5, "tick"], [64.5, "chime"], [65.75, "whoosh"],
  [66, "boom"], ...[69.5, 69.75, 70, 70.25, 70.5].map((t) => [t, "hit"]), [73.75, "whoosh"],
  [74, "boom"], [76, "chime"],
];
