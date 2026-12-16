import type { SentAnswer } from "./your-application";

export type KeyAnswer = SentAnswer & { group: string };

const GROUPS: [string, RegExp][] = [
  ["Work Authorization", /authori[sz]ed to work|work authori[sz]ation|sponsor|visa|right to work/i],
  ["LinkedIn", /linkedin/i],
  ["GitHub", /github/i],
  ["Website", /website|portfolio|personal (site|url|page)|web ?site/i],
  ["Email", /e-?mail/i],
  ["Phone", /phone|mobile|telephone/i],
  ["Location", /\b(location|city|address|zip|postal|state|province|country)\b/i],
  [
    "Name",
    /^(please )?(enter |provide )?(your )?(full |first |last |legal |preferred |middle )?name\W*$/i,
  ],
];

const LONGEST_FACT = 200;

const isWritten = ({ answer, ai }: SentAnswer) =>
  ai || (typeof answer === "string" && answer.length > LONGEST_FACT);

export function splitAnswers(answers: SentAnswer[]) {
  const key: KeyAnswer[] = [];
  const rest: SentAnswer[] = [];
  for (const answer of answers) {
    const group = isWritten(answer)
      ? undefined
      : GROUPS.find(([, pattern]) => pattern.test(answer.question))?.[0];
    if (group) key.push({ ...answer, group });
    else rest.push(answer);
  }
  return { key, rest };
}
