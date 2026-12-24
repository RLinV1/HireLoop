export type Claim = {
  kind: "number" | "name" | "date" | "outcome";
  text: string;
  sentence: string;
};

export function stillSaid(claims: Claim[], text: string): Claim[] {
  return claims.filter((claim) => text.includes(claim.text));
}
