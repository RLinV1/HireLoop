import { useEffect, useState, type RefObject } from "react";

/** A mask for a row that scrolls sideways: 32px of fade at each end with
 *  more past it. */
export function useEdgeFade(row: RefObject<HTMLElement | null>): string | undefined {
  const [more, setMore] = useState({ start: false, end: false });
  useEffect(() => {
    const box = row.current;
    if (!box) return;
    const edges = () =>
      setMore({
        start: box.scrollLeft > 1,
        end: box.scrollLeft + box.clientWidth < box.scrollWidth - 1,
      });
    const sized = new ResizeObserver(edges);
    sized.observe(box);
    if (box.firstElementChild) sized.observe(box.firstElementChild);
    box.addEventListener("scroll", edges, { passive: true });
    return () => {
      sized.disconnect();
      box.removeEventListener("scroll", edges);
    };
  }, [row]);

  if (!more.start && !more.end) return undefined;
  const from = more.start ? "transparent, black 32px" : "black";
  const to = more.end ? "black calc(100% - 32px), transparent" : "black";
  return `linear-gradient(to right, ${from}, ${to})`;
}
