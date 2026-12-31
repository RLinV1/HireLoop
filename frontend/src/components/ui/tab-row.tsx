"use client";

import { useEffect, useRef } from "react";

import { TabLinks, type TabLink } from "@/components/ui/tabs";
import { useEdgeFade } from "@/components/ui/use-edge-fade";
import { cn } from "@/lib/cn";

/**
 * A page's own row of tabs, which may scroll sideways on a phone. The scroll
 * is on a wrapper and the tabs keep their own width (`min-w-max`), so the
 * open tab's underline still sits on the rule; with the scroll on the tabs'
 * own row, the rule's line was clipped away. The wrapper's padding leaves the
 * focus ring room. The open tab is scrolled into the row sideways only:
 * `scrollIntoView` moved the page too, on a return to a page scrolled down.
 * An end with more tabs past it fades out (`useEdgeFade`), as there is no bar.
 */
export function TabRow({
  label,
  value,
  options,
  shallow = false,
  className,
}: {
  label: string;
  value: string;
  options: TabLink[];
  shallow?: boolean;
  className?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const maskImage = useEdgeFade(row);
  useEffect(() => {
    const box = row.current;
    const tab = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !tab) return;
    const show = () => {
      const frame = box.getBoundingClientRect();
      const at = tab.getBoundingClientRect();
      if (at.left < frame.left + 40) box.scrollLeft -= frame.left - at.left + 40;
      else if (at.right > frame.right - 40) box.scrollLeft += at.right - frame.right + 40;
    };
    const sized = new ResizeObserver(show);
    sized.observe(box);
    sized.observe(tab);
    return () => sized.disconnect();
  }, [value]);

  return (
    <div
      ref={row}
      style={{ maskImage }}
      className={cn("-mx-1 -mt-1 [scrollbar-width:none] overflow-x-auto px-1 pt-1", className)}
    >
      <TabLinks
        ruled
        shallow={shallow}
        label={label}
        value={value}
        className="min-w-max"
        options={options}
      />
    </div>
  );
}
