import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  hasConnections,
  linkedInFor,
  mailHref,
  noteTarget,
  searchHref,
  sourceHref,
} from "./connections.ts";

test("search links open only https LinkedIn and Google searches", () => {
  const ok = "https://www.linkedin.com/search/results/people/?keywords=Acme+recruiter";
  assert.equal(searchHref(ok), ok);
  assert.equal(
    searchHref("https://www.google.com/search?q=site%3Aacme.com"),
    "https://www.google.com/search?q=site%3Aacme.com",
  );
  assert.equal(searchHref("http://www.linkedin.com/search/results/people/"), null);
  assert.equal(searchHref("https://evil.example/search"), null);
  assert.equal(searchHref("javascript:alert(1)"), null);
  assert.equal(searchHref("not a url"), null);
});

test("a posting's address becomes a mailto only when it reads as one", () => {
  assert.equal(mailHref("jane@acme.com"), "mailto:jane@acme.com");
  assert.equal(mailHref("jane@acme.com?cc=x@y.com"), null);
  assert.equal(mailHref("<script>@x.com"), null);
  assert.equal(mailHref(null), null);
});

test("an alumni search drafts its note for that school", () => {
  const link = {
    kind: "alumni" as const,
    label: "Stony Brook University alumni at Acme",
    why: "",
    url: "",
  };
  assert.deepEqual(noteTarget(link), { kind: "alumni", school: "Stony Brook University" });
  assert.deepEqual(noteTarget({ ...link, kind: "recruiter", label: "Recruiters at Acme" }), {
    kind: "recruiter",
    school: null,
  });
});

test("a web search's source opens only over https", () => {
  assert.equal(sourceHref("https://acme.com/team"), "https://acme.com/team");
  assert.equal(sourceHref("http://acme.com/team"), null);
  assert.equal(sourceHref("javascript:alert(1)"), null);
  assert.equal(sourceHref("https://localhost/x"), null);
  assert.equal(sourceHref("not a url"), null);
});

test("people the applicant knows are enough to show the section", () => {
  const none = {
    company: "Acme",
    title: "",
    schools: [],
    contacts: [],
    searches: [],
    job_posting_id: null,
  };
  const ada = { name: "Ada Quill", profile_url: null, position: "", connected_on: null };
  assert.equal(hasConnections(null), false);
  assert.equal(hasConnections(none), false);
  assert.equal(hasConnections({ ...none, known: [ada], known_total: 1 }), true);
});

test("a person's LinkedIn is their own profile, or a search for them", () => {
  const profile = "https://www.linkedin.com/in/dana";
  assert.deepEqual(linkedInFor("Dana Park", "A&B", profile), { href: profile, profile: true });
  const search = {
    href: "https://www.linkedin.com/search/results/people/?keywords=Dana+Park+A%26B",
    profile: false,
  };
  assert.deepEqual(linkedInFor("Dana Park", "A&B", "https://ab.com/team"), search);
  assert.deepEqual(linkedInFor("Dana Park", "A&B", "https://notlinkedin.com/in/dana"), search);
  assert.deepEqual(linkedInFor("Dana Park", "A&B", null), search);
});

test("a contact named in the posting shows the email address as text", () => {
  const folder = "../app/(seeker)/jobs/[jobId]";
  const read = (name: string) =>
    readFileSync(new URL(`${folder}/${name}`, import.meta.url), "utf8");
  assert.match(read("connections.tsx"), /<PersonCard[^/]*?email=\{contact\.email\}/s);
  assert.match(
    read("person-card.tsx"),
    /\{email && <p className="[^"]*break-words[^"]*">\{email\}<\/p>\}/,
  );
});
