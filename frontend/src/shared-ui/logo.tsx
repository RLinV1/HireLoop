import { cn } from "./cn.ts";

/**
 * The HireLoop logo: a loop arrow around a check mark (the application goes
 * round the loop and comes back hired), beside "hireloop" in Figtree Bold.
 * It is original to HireLoop (2026-12-10) and replaced the upstream mark.
 *
 * All of it is drawn here, with no image files. The word is Figtree's own
 * outlines (OFL) at a 100-unit type size, tracked -1.5%, so it renders the
 * same everywhere without loading the font. Every part shares one box, 100
 * units tall, with the word's baseline at 77.7 and the "p" descender at 97.7.
 * The mark is a 100-unit square, so it fills the box and centres on the
 * word's lowercase. The lockup, the mark alone and the word alone all use that
 * box, so the two halves of <LogoLockup> sit on one baseline just by being the
 * same height, and every size below is only a height.
 *
 * The same mark, white on an indigo rounded square, is the app icon
 * (public/hireloop-icon.svg); `npm run favicon` rasterises it into the
 * favicon and the extension's icons. public/hireloop-logo.svg is the lockup
 * as a file, for the README. Change all three together.
 *
 * Colour is currentColor, set with text-* classes, so the tokens drive it. The
 * mark is indigo everywhere and the word ink, so the logo reads the same
 * wherever it shows.
 *
 * Classes go through cn() because the size map sets a height: a caller passing
 * `h-8` has to beat the `h-7` below, and plain joining would leave the
 * winner to stylesheet order rather than to the override.
 */

/** The shared box's height, in units of the word's 100-unit type size. */
const HEIGHT = 100;
const MARK_WIDTH = 100;
/** Mark to word: 24% of the mark's height. */
const GAP = 24;
const WORD_WIDTH = 360;
const LOCKUP_WIDTH = MARK_WIDTH + GAP + WORD_WIDTH;

/** "hireloop", Figtree Bold outlined, its baseline at y 77.7. */
const WORD =
  "M1 77.7V7.7H14.2V34.1Q16.7 30.4 20.4 28.4Q24.1 26.5 28.7 26.5Q34.7 26.5 38.8 28.9Q43 31.3 45.2 36.4Q47.4 41.4 47.4 49.4V77.7H34.2V52.1Q34.2 47 33 44.2Q31.8 41.4 29.7 40.2Q27.6 38.9 24.8 38.9Q19.7 38.8 17 42Q14.2 45.2 14.2 51.5V77.7ZM57.2 77.7V27.7H70.4V77.7ZM63.8 19.6Q60.8 19.6 58.5 17.3Q56.2 15.1 56.2 12Q56.2 8.9 58.5 6.7Q60.8 4.4 63.8 4.4Q66.9 4.4 69.2 6.7Q71.4 8.9 71.4 12Q71.4 15.1 69.2 17.3Q66.9 19.6 63.8 19.6ZM81.1 77.7V27.7H94.3V36.9Q97.4 32.2 102.1 29.8Q106.9 27.5 112 27.5V40.3Q107.4 40.3 103.4 41.4Q99.3 42.5 96.8 45Q94.3 47.5 94.3 51.4V77.7ZM140.1 78.9Q132.7 78.9 127 75.6Q121.3 72.2 118 66.3Q114.8 60.4 114.8 52.7Q114.8 45 118.2 39.1Q121.5 33.2 127.3 29.9Q133.2 26.5 140.8 26.5Q147.4 26.5 152.9 29.9Q158.5 33.4 161.8 40Q165.2 46.7 165.2 56.2H128.6Q129.1 61.2 132.9 64.2Q136.7 67.1 141.5 67.1Q145.6 67.1 148.2 65.3Q150.8 63.6 152.2 60.8L164 65.4Q161.9 69.6 158.6 72.7Q155.2 75.7 150.6 77.3Q146 78.9 140.1 78.9ZM129.3 46.4H150.9Q150.6 43.3 148.9 41.4Q147.2 39.5 144.9 38.6Q142.6 37.7 140.4 37.7Q138.3 37.7 135.9 38.5Q133.4 39.4 131.6 41.3Q129.7 43.2 129.3 46.4ZM171.4 77.7V7.7H184.6V77.7ZM218 78.9Q210.4 78.9 204.4 75.6Q198.5 72.2 195.2 66.3Q191.8 60.4 191.8 52.7Q191.8 45 195.1 39.1Q198.4 33.2 204.3 29.9Q210.2 26.5 217.8 26.5Q225.5 26.5 231.4 29.9Q237.3 33.2 240.6 39.1Q243.9 45 243.9 52.7Q243.9 60.4 240.6 66.3Q237.3 72.2 231.5 75.6Q225.6 78.9 218 78.9ZM218 66.7Q221.7 66.7 224.5 64.9Q227.3 63.1 228.8 60Q230.4 56.8 230.4 52.7Q230.4 48.6 228.8 45.4Q227.2 42.3 224.4 40.5Q221.5 38.7 217.8 38.7Q214.2 38.7 211.3 40.5Q208.5 42.3 206.9 45.4Q205.3 48.6 205.3 52.7Q205.3 56.8 206.9 60Q208.5 63.1 211.4 64.9Q214.3 66.7 218 66.7ZM274.6 78.9Q267 78.9 261 75.6Q255.1 72.2 251.8 66.3Q248.4 60.4 248.4 52.7Q248.4 45 251.7 39.1Q255 33.2 260.9 29.9Q266.8 26.5 274.4 26.5Q282.1 26.5 288 29.9Q293.9 33.2 297.2 39.1Q300.5 45 300.5 52.7Q300.5 60.4 297.2 66.3Q293.9 72.2 288.1 75.6Q282.2 78.9 274.6 78.9ZM274.6 66.7Q278.3 66.7 281.1 64.9Q283.9 63.1 285.4 60Q287 56.8 287 52.7Q287 48.6 285.4 45.4Q283.8 42.3 281 40.5Q278.1 38.7 274.4 38.7Q270.8 38.7 267.9 40.5Q265.1 42.3 263.5 45.4Q261.9 48.6 261.9 52.7Q261.9 56.8 263.5 60Q265.1 63.1 268 64.9Q270.9 66.7 274.6 66.7ZM308.2 97.7V27.7H320.6L321.2 34.8Q323.7 30.8 327.6 28.7Q331.4 26.5 336.5 26.5Q343.4 26.5 348.4 29.7Q353.5 32.9 356.3 38.8Q359.1 44.6 359.1 52.7Q359.1 60.7 356.3 66.6Q353.5 72.5 348.4 75.7Q343.4 78.9 336.5 78.9Q331.5 78.9 327.7 76.8Q323.9 74.7 321.4 70.9V97.7ZM333.1 66.8Q336.7 66.8 339.4 65Q342.2 63.2 343.8 60Q345.4 56.8 345.4 52.7Q345.4 48.6 343.9 45.4Q342.3 42.2 339.6 40.5Q336.8 38.7 333.2 38.7Q329.8 38.7 327.1 40.5Q324.4 42.3 322.9 45.4Q321.4 48.6 321.4 52.7Q321.4 56.8 322.9 60Q324.4 63.2 327 65Q329.7 66.8 333.1 66.8Z";

/** The mark's three strokes, in the 100-unit box. */
const MARK = {
  loop: "M82.01 42.19A34.07 34.07 0 1 1 36.46 22.59",
  arrowhead: "M30.13 7.97L54.74 20.11L42.79 37.21Z",
  check: "M36.81 54.95 L46.15 64.29 L63.19 46.7",
} as const;

const SIZES = {
  /** Company bar's corner cell: the lockup, the mark in indigo. 28px tall
   *  renders ~136px wide, the word's ascenders ~20px tall. */
  bar: { part: "lockup", figure: "text-brand", classes: "h-7" },
  /** The mark alone, in indigo, in the bar's 28px box: 28px wide. */
  mark: { part: "mark", figure: "text-brand", classes: "h-7" },
  /** The word alone, in the same 28px box, so beside the mark it sits on the
   *  lockup's baseline: ~101px wide. */
  wordmark: { part: "word", figure: "text-ink", classes: "h-7" },
  /** Auth card: the lockup with the mark in indigo. 35px tall renders
   *  ~169px wide. */
  card: { part: "lockup", figure: "text-brand", classes: "h-[35px]" },
} as const;

const WIDTHS = { lockup: LOCKUP_WIDTH, mark: MARK_WIDTH, word: WORD_WIDTH };

type LogoProps = {
  size?: keyof typeof SIZES;
  /** Hidden from assistive tech, for the word beside a mark that already says
   *  "HireLoop", so the name is not read twice. */
  decorative?: boolean;
  className?: string;
};

export function Logo({ size = "bar", decorative = false, className }: LogoProps) {
  const { part, figure, classes } = SIZES[size];

  return (
    <svg
      viewBox={`0 0 ${WIDTHS[part]} ${HEIGHT}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "HireLoop"}
      aria-hidden={decorative || undefined}
      className={cn("block w-auto shrink-0", classes, className)}
    >
      {part !== "word" && (
        <g className={figure}>
          <path
            d={MARK.loop}
            fill="none"
            stroke="currentColor"
            strokeWidth={15.38}
            strokeLinecap="round"
          />
          <path
            d={MARK.arrowhead}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={3.3}
            strokeLinejoin="round"
          />
          <path
            d={MARK.check}
            fill="none"
            stroke="currentColor"
            strokeWidth={12.09}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {part !== "mark" && (
        <path
          d={WORD}
          fill="currentColor"
          className="text-ink"
          transform={part === "lockup" ? `translate(${MARK_WIDTH + GAP} 0)` : undefined}
        />
      )}
    </svg>
  );
}

/** The word's outline and its box, for a page that fills the word its own
 *  way: the marketing footer draws it from job titles. */
export const LOGO_WORD = { d: WORD, width: WORD_WIDTH, height: HEIGHT } as const;

/**
 * The seeker shell's logo: the mark and the word drawn as two pieces, so the
 * panel can fade only the word when it collapses to its rail
 * (`wordmarkHidden`) and keep the mark where it is. Both share the lockup's
 * box, so equal heights put the word on the mark's baseline, and gap-2 (8px)
 * is close to the lockup's own gap at 28px (6.7px).
 */
export function LogoLockup({
  wordmarkHidden = false,
  className,
}: {
  wordmarkHidden?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Logo size="mark" />
      <Logo
        size="wordmark"
        decorative
        className={cn("transition-opacity duration-200 ease-linear", wordmarkHidden && "opacity-0")}
      />
    </span>
  );
}
