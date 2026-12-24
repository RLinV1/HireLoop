import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";

import Link from "@/components/intent-link";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { pageNumbers } from "@/lib/companies";

export function PageLinks({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  const step = cn(buttonClasses({ variant: "secondary", size: "sm" }), "gap-1 px-2 sm:px-3");
  return (
    <nav aria-label="Pages" className="mt-6">
      <ul className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        {page > 1 && (
          <li>
            <Link href={href(page - 1)} aria-label="Previous page" className={step}>
              <CaretLeftIcon aria-hidden className="size-4" />
              <span className="hidden sm:inline">Previous</span>
            </Link>
          </li>
        )}
        {pageNumbers(page, pages).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} aria-hidden className="text-ink-meta w-4 text-center">
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={href(n)}
                aria-label={`Page ${n}`}
                aria-current={n === page ? "page" : undefined}
                className={cn(
                  buttonClasses({ variant: n === page ? "default" : "secondary", size: "sm" }),
                  "min-w-8 px-1.5 tabular-nums sm:min-w-9",
                )}
              >
                {n.toLocaleString("en-US")}
              </Link>
            </li>
          ),
        )}
        {page < pages && (
          <li>
            <Link href={href(page + 1)} aria-label="Next page" className={step}>
              <span className="hidden sm:inline">Next</span>
              <CaretRightIcon aria-hidden className="size-4" />
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
