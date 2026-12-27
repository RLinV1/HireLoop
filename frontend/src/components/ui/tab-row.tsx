"use client";

import { useEffect, useRef } from "react";

import { TabLinks, type TabLink } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";

/**
 * A page's own row of tabs, which may scroll sideways on a phone. The scroll
 * is on a wrapper and the tabs keep their own width (`min-w-max`), so the
 * open tab's underline still sits on the rule; with the scroll on the tabs'
 * own row, the rule's line was clipped away. The wrapper's padding leaves the
 * focus ring room. The open tab is scrolled into the row sideways only:
 * `scrollIntoView` moved the page too, on a return to a page scrolled down.
 */
export function TabRow({
  label,
  value,
  options,
  className,
}: {
  label: string;
  value: string;
  options: TabLink[];
  className?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = row.current;
    const tab = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !tab) return;
    const show = () => {
      const frame = box.getBoundingClientRect();
      const at = tab.getBoundingClientRect();
      if (at.left < frame.left) box.scrollLeft -= frame.left - at.left + 16;
      else if (at.right > frame.right) box.scrollLeft += at.right - frame.right + 16;
    };
    const sized = new ResizeObserver(show);
    sized.observe(box);
    sized.observe(tab);
    return () => sized.disconnect();
  }, [value]);

  return (
    <div
      ref={row}
      className={cn("-mx-1 -mt-1 [scrollbar-width:none] overflow-x-auto px-1 pt-1", className)}
    >
      <TabLinks ruled label={label} value={value} className="min-w-max" options={options} />
    </div>
  );
}
