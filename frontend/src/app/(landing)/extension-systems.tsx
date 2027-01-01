import { cn } from "@/lib/cn";

import { extensionSystems, hiringSystems } from "./data";
import { FaviconLogo } from "./favicon-logo";
import { CONTAINER, TYPE } from "./layout-parts";

const logoOf = (name: string) => hiringSystems.find((system) => system.name === name)?.logo;

export function ExtensionSystems() {
  return (
    <section aria-labelledby="extension-systems-title" className="py-10 sm:py-12">
      <div className={CONTAINER}>
        <h2 id="extension-systems-title" className={cn(TYPE.card, "text-ink text-center")}>
          Fills applications on these hiring systems
        </h2>
        <ul
          aria-label="Hiring systems tested on real job postings"
          className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-3 sm:mt-10 sm:gap-4"
        >
          {extensionSystems.works.map((name) => {
            const logo = logoOf(name);
            return (
              <li
                key={name}
                className="bg-well text-ink flex h-12 items-center gap-2.5 rounded-full px-4 text-base font-medium sm:h-16 sm:gap-3 sm:px-6 sm:text-xl"
              >
                {logo && (
                  <FaviconLogo src={logo} className="-ml-1 size-8 rounded-lg sm:-ml-2 sm:size-10" />
                )}
                {name}
              </li>
            );
          })}
        </ul>
        <p className="text-ink-meta mt-8 text-center text-base text-pretty">
          Still being tested: {extensionSystems.testing.slice(0, -1).join(", ")} and{" "}
          {extensionSystems.testing.at(-1)}.
        </p>
      </div>
    </section>
  );
}
