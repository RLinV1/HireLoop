export type Claim = {
  kind: "number" | "name" | "date" | "outcome";
  text: string;
  sentence: string;
};

export function stillSaid(claims: Claim[], text: string): Claim[] {
  return claims.filter((claim) => {
    const said = claim.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<!\\w|\\d[.,])${said}(?!\\w|[.,]\\d)`).test(text);
  });
}
