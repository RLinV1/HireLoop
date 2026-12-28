import { extensionSystems, hiringSystems } from "./data";
import { FaviconLogo } from "./favicon-logo";
import { CONTAINER, SectionHeading } from "./layout-parts";

const logoOf = (name: string) => hiringSystems.find((system) => system.name === name)?.logo;

export function ExtensionSystems() {
  return (
    <section aria-labelledby="extension-systems-title" className="py-16 sm:py-24">
      <div className={CONTAINER}>
        <SectionHeading
          id="extension-systems-title"
          title="Fills the forms companies use"
          subtitle="We tested the Chrome extension on real job postings from these hiring systems. You review every answer, and it leaves what it doesn't know for you."
        />
        <ul
          aria-label="Hiring systems tested on real job postings"
          className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-3 sm:mt-12 sm:grid-cols-3"
        >
          {extensionSystems.works.map((name) => {
            const logo = logoOf(name);
            return (
              <li key={name} className="bg-well flex items-center gap-3 rounded-2xl p-4">
                {logo ? (
                  <FaviconLogo src={logo} />
                ) : (
                  <span
                    aria-hidden="true"
                    className="text-ink bg-panel grid size-9 shrink-0 place-items-center rounded-[10px] font-semibold shadow-[inset_0_0_0_1px_rgb(15_23_42/0.08)]"
                  >
                    {name[0]}
                  </span>
                )}
                <span className="text-ink min-w-0 font-medium">{name}</span>
              </li>
            );
          })}
        </ul>
        <p className="text-ink-meta mx-auto mt-8 max-w-2xl text-center text-base text-pretty">
          Still being tested: {extensionSystems.testing.slice(0, -1).join(", ")} and{" "}
          {extensionSystems.testing.at(-1)}. The extension tries these and other company forms too,
          so check every field.
        </p>
      </div>
    </section>
  );
}
