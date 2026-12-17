import assert from "node:assert/strict";
import { test } from "node:test";

import { hasCompanyContent } from "./company-content.ts";

const none = { company: null, about: false, connections: null };
const fact = { category: "team", fact: "x", url: "https://a.com", published: null };

test("a company with nothing to show has no Company tab", () => {
  assert.equal(hasCompanyContent(none), false);
  assert.equal(
    hasCompanyContent({
      ...none,
      company: { company: "A", website: "javascript:alert(1)", facts: [] },
      connections: { contacts: [], searches: [] },
    }),
    false,
  );
});

test("any one of facts, posting text, a website or connections keeps the tab", () => {
  const company = { company: "A", website: null, facts: [] };
  assert.equal(hasCompanyContent({ ...none, company: { ...company, facts: [fact] } }), true);
  assert.equal(hasCompanyContent({ ...none, about: true }), true);
  assert.equal(
    hasCompanyContent({ ...none, company: { ...company, website: "https://a.com" } }),
    true,
  );
  assert.equal(
    hasCompanyContent({
      ...none,
      connections: { contacts: [], searches: [{}] },
    } as Parameters<typeof hasCompanyContent>[0]),
    true,
  );
});
