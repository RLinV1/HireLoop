// Prints fresh secrets for the self-hosted Supabase stack as KEY=value lines.
// Called by generate-keys.sh, which merges them into selfhost/.env. Node's
// built-in crypto only; no packages.
//
//   POSTGRES_PASSWORD  password of `postgres` and the auth/storage service roles
//   JWT_SECRET         HS256 secret. Required by GoTrue's config and used by
//                      Storage to sign its own signed URLs; never published,
//                      and GoTrue signs nothing with it (JWT_KEYS has no
//                      symmetric key, so GoTrue accepts ES256 only).
//   JWT_KEYS           GoTrue's signing key: a JSON array with one EC P-256
//                      private JWK. Access tokens are ES256 and their public
//                      half is served at /auth/v1/.well-known/jwks.json.
//   JWT_JWKS           The same key, public half only, for Storage to verify.
//   ANON_KEY           ES256 JWT {role: anon}, signed with JWT_KEYS.
//   SERVICE_ROLE_KEY   ES256 JWT {role: service_role}, signed with JWT_KEYS.
//   SITE_ACCOUNTS_KEY  32 random bytes, base64: the API seals the passwords the
//                      extension makes for job sites with it. Written once,
//                      never rotated: a new one can't open the saved ones.
import crypto from "node:crypto";

const b64url = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = privateKey.export({ format: "jwk" });
const kid = crypto.randomUUID();

const signingJwk = { kty: "EC", kid, use: "sig", alg: "ES256", key_ops: ["sign", "verify"], crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d };
const publicJwk = { kty: "EC", kid, use: "sig", alg: "ES256", key_ops: ["verify"], crv: jwk.crv, x: jwk.x, y: jwk.y };

function signES256(payload) {
  const data = `${b64url({ alg: "ES256", typ: "JWT", kid })}.${b64url(payload)}`;
  const sig = crypto.sign("SHA256", Buffer.from(data), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${data}.${sig.toString("base64url")}`;
}

const iat = Math.floor(Date.now() / 1000);
const exp = iat + 10 * 365 * 24 * 3600; // 10 years; rotate by re-running with --rotate-jwt

const out = {
  POSTGRES_PASSWORD: crypto.randomBytes(24).toString("hex"),
  JWT_SECRET: crypto.randomBytes(32).toString("hex"),
  // A Fernet key (32 bytes, url-safe base64 with padding) for stored Gmail secrets.
  GMAIL_ENCRYPTION_KEY: crypto.randomBytes(32).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"),
  JWT_KEYS: JSON.stringify([signingJwk]),
  JWT_JWKS: JSON.stringify({ keys: [publicJwk] }),
  ANON_KEY: signES256({ role: "anon", iss: "supabase", iat, exp }),
  SERVICE_ROLE_KEY: signES256({ role: "service_role", iss: "supabase", iat, exp }),
  SITE_ACCOUNTS_KEY: crypto.randomBytes(32).toString("base64"),
  GRAFANA_PASSWORD: crypto.randomBytes(16).toString("hex"),
};

for (const [k, v] of Object.entries(out)) console.log(`${k}=${v}`);
