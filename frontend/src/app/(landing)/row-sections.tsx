import type { CSSProperties } from "react";

import { cn } from "@/lib/cn";

import { Arrive } from "./arrive";
import { DraftLines } from "./draft-lines";
import { FEATURES, type FeatureSlug } from "./features/catalog";
import { featureContent } from "./features/content";
import { FeatureIcon } from "./features/feature-icon";
import { CONTAINER, studioGround, TYPE } from "./layout-parts";
import { RowStage } from "./row-stage";

const PRODUCTS = [
  "matching",
  "resumes",
  "auto-apply",
  "tracker",
] as const satisfies readonly FeatureSlug[];

export function ProductSections() {
  return PRODUCTS.map((slug, i) => {
    const page = FEATURES[slug];
    const content = featureContent[slug];
    return (
      <section key={slug} aria-labelledby={`product-${slug}`} className="py-14 sm:py-20">
        <div className={CONTAINER}>
          <div className="relative">
            <DraftLines gap="1.5rem" />
            <RowStage
              flip={i % 2 === 1}
              ground={studioGround({ glow: page.glow })}
              accent={page.glow}
              heading={
                <Arrive>
                  <p className="rise text-ink inline-flex items-center gap-3 text-lg font-medium">
                    <FeatureIcon feature={page} size="md" />
                    {page.name}
                  </p>
                  <h2
                    id={`product-${slug}`}
                    className={cn(TYPE.product, "rise text-ink mt-4 max-w-[12em]")}
                    style={{ "--rise": "0.1s" } as CSSProperties}
                  >
                    {content.hero.title}
                  </h2>
                </Arrive>
              }
              rows={content.sections.map((section) => ({
                title: section.title,
                body: section.body,
                icon: <section.icon />,
                visual: <section.visual />,
              }))}
            />
          </div>
        </div>
      </section>
    );
  });
}
