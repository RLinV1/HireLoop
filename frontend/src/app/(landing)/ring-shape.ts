export type Ring = {
  width: number;
  height: number;
  halfWidth: number;
  halfHeight: number;
  corner: number;
  thick: number;
};

export const RINGS = {
  wide: { width: 1040, height: 580, halfWidth: 478, halfHeight: 248, corner: 248, thick: 42 },
  phone: { width: 330, height: 500, halfWidth: 143, halfHeight: 228, corner: 94, thick: 22 },
} satisfies Record<string, Ring>;

export function lengthOf({ halfWidth, halfHeight, corner }: Ring): number {
  return (halfWidth + halfHeight - corner * 2) * 4 + Math.PI * 2 * corner;
}

export function pointAt(ring: Ring, at: number) {
  const { corner } = ring;
  const across = ring.halfWidth - corner;
  const up = ring.halfHeight - corner;
  const bend = (Math.PI / 2) * corner;
  const sides = [across, up * 2, across * 2, up * 2, across];
  const corners = [
    [across, up],
    [across, -up],
    [-across, -up],
    [-across, up],
  ];
  let left = (((at % 1) + 1) % 1) * lengthOf(ring);
  for (let i = 0; i < 5; i += 1) {
    const length = sides[i];
    const facing = Math.PI / 2 - (i * Math.PI) / 2;
    const nx = Math.cos(facing);
    const ny = Math.sin(facing);
    if (left <= length || (i === 4 && left <= length + 1e-6)) {
      const from = i === 0 ? { x: 0, y: ring.halfHeight } : startOf(corners[i - 1], nx, ny, corner);
      return { x: from.x + ny * left, y: from.y - nx * left, nx, ny };
    }
    left -= length;
    if (left <= bend) {
      const angle = facing - left / corner;
      const [cx, cy] = corners[i];
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return { x: cx + cos * corner, y: cy + sin * corner, nx: cos, ny: sin };
    }
    left -= bend;
  }
  return { x: 0, y: ring.halfHeight, nx: 0, ny: 1 };
}

function startOf([cx, cy]: number[], nx: number, ny: number, corner: number) {
  return { x: cx + nx * corner, y: cy + ny * corner };
}

const STOPS: [number, number][] = [
  [0, 0xa9ccfb],
  [0.14, 0xb9c4fd],
  [0.22, 0xe3c3f3],
  [0.29, 0xfbcfc0],
  [0.37, 0xfbe0a0],
  [0.48, 0xfbdc9a],
  [0.58, 0xf9bfc4],
  [0.68, 0xefb0dd],
  [0.78, 0xc9bdf8],
  [0.85, 0xa5d3f3],
  [0.92, 0xa9e3c5],
  [1, 0xa9ccfb],
];

const parts = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

export function colorAt(turn: number): number[] {
  const next = Math.max(
    1,
    STOPS.findIndex(([stop]) => stop >= turn),
  );
  const [from, low] = STOPS[next - 1];
  const [to, high] = STOPS[next];
  const mix = (turn - from) / (to - from);
  const end = parts(high);
  return parts(low).map((value, i) => value + (end[i] - value) * mix);
}

const SAMPLE = 60;
const SLOW_MS = 40;

export function frameBudget(): (ms: number) => "ok" | "lighter" | "still" {
  let times: number[] = [];
  let lighter = false;
  return (ms) => {
    times.push(ms);
    if (times.length < SAMPLE) return "ok";
    const middle = times.sort((a, b) => a - b)[SAMPLE / 2];
    times = [];
    if (middle <= SLOW_MS) return "ok";
    if (lighter) return "still";
    lighter = true;
    return "lighter";
  };
}
