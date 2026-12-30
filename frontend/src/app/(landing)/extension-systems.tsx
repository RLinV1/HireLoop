import { extensionSystems, hiringSystems } from "./data";
import { FaviconLogo } from "./favicon-logo";
import { CONTAINER } from "./layout-parts";

const logoOf = (name: string) => hiringSystems.find((system) => system.name === name)?.logo;

export function ExtensionSystems() {
  return (
    <section aria-labelledby="extension-systems-title" className="py-14 sm:py-20">
      <div className={CONTAINER}>
        <h2
          id="extension-systems-title"
          className="text-ink text-center text-xl font-semibold text-balance"
        >
          Fills applications on these hiring systems
        </h2>
        <ul
          aria-label="Hiring systems tested on real job postings"
          className="mx-auto mt-7 flex max-w-4xl flex-wrap justify-center gap-3"
        >
          {extensionSystems.works.map((name) => {
            const logo = logoOf(name);
            return (
              <li
                key={name}
                className="bg-well text-ink flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium"
              >
                {logo && <FaviconLogo src={logo} className="-ml-1 size-6 rounded-md" />}
                {name}
              </li>
            );
          })}
        </ul>
        <p className="text-ink-meta mt-6 text-center text-sm text-pretty">
          Still being tested: {extensionSystems.testing.slice(0, -1).join(", ")} and{" "}
          {extensionSystems.testing.at(-1)}.
        </p>
      </div>
    </section>
  );
}
