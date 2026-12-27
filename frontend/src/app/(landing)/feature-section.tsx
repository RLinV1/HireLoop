import { FeaturePanels } from "./feature-panels";
import { FEATURES, type FeatureSlug } from "./features/catalog";
import { featureContent } from "./features/content";
import { CONTAINER, SectionHeading, studioGround } from "./layout-parts";

const SHOWN = [
  { slug: "matching", line: "Every job scored on how well you fit." },
  { slug: "resumes", line: "One experience bank, a resume for every job." },
  { slug: "auto-apply", line: "Forms filled in, and submitted when nothing is left for you." },
  { slug: "tracker", line: "Every job you save or apply to, in one list." },
] as const satisfies readonly { slug: FeatureSlug; line: string }[];

export function FeatureSection() {
  return (
    <section aria-labelledby="features-title" className="py-14 sm:py-20">
      <div className={CONTAINER}>
        <SectionHeading id="features-title" title="Find it. Tailor it. Send it." />
        <div className="mt-10 sm:mt-14">
          <FeaturePanels
            panels={SHOWN.map(({ slug, line }) => {
              const { name, href, glow } = FEATURES[slug];
              const { visual: Visual } = featureContent[slug].sections[0];
              return { name, line, href, ground: studioGround({ glow }), visual: <Visual /> };
            })}
          />
        </div>
      </div>
    </section>
  );
}
