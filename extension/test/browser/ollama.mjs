// The persona run with a real local model: starts the stack's Ollama
// service, turns Local AI on (Settings > AI Models is off by default), pulls MODEL, points the API at it with a long enough
// wait for resume readings, scores the model's resume readings against the
// persona set's answer keys (backend/app/scripts/reading_score.py, inside
// the API container), then runs test/browser/personas.mjs with DRAFTS=1, so
// every upload is read by the model and each person gets one drafted answer.
// Run it on your own computer from extension/ (any OS with Docker):
//
//   node test/browser/ollama.mjs
//   MODEL=qwen3.5:9b WAIT_SCALE=10 node test/browser/ollama.mjs
//
// MODEL (default qwen3.5:4b, the stack's default) is any Ollama model tag;
// a bigger one reads better and slower. WAIT_SCALE (default 6) multiplies
// the API's 10-40 s wait for a resume reading (RESUME_MODEL_WAIT_SCALE);
// with too short a wait the parser's reading is saved and the run says
// "read by parser". CHROME_PATH as for personas.mjs. Nothing leaves your
// machine but Ollama's own model download.
//
// A model chosen in the web app (Settings > AI Models, docs/ai-models.md)
// wins over MODEL for uploads and drafts; the reading score uses MODEL.
// Choose the same one there, or none, so both parts test one model.
import { execFileSync, spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const compose = ["compose", "-f", path.join(root, "selfhost", "docker-compose.yml")];
const MODEL = process.env.MODEL || "qwen3.5:4b";
const SCALE = process.env.WAIT_SCALE || "6";
const env = {
  ...process.env,
  SCOUT_BASE_URL: "http://ollama:11434/v1",
  SCOUT_MODEL: MODEL,
  SCOUT_API_KEY: "",
  SCOUT_ENDPOINTS: "[]",
  RESUME_MODEL_WAIT_SCALE: SCALE,
  AI_AUTOFILL_CAP: process.env.AI_AUTOFILL_CAP || "100",
};

function docker(args, opts = {}) {
  console.log(`$ docker ${args.join(" ")}`);
  const run = spawnSync("docker", args, { stdio: "inherit", env, ...opts });
  if (run.status !== 0) throw new Error(`docker ${args[args.length - 1]} failed (${run.status})`);
}

docker([...compose, "up", "-d", "ollama"]);
docker([...compose, "exec", "-T", "ollama", "ollama", "pull", MODEL]);
// Local AI is off until turned on (docs/ai-models.md); the API reads the
// switch when it starts, just below.
docker([...compose, "exec", "-T", "db", "psql", "-U", "postgres", "-c",
  "INSERT INTO ai_settings (id, local_enabled) VALUES (1, true) ON CONFLICT (id) DO UPDATE SET local_enabled = true"]);
// Recreates the API with the model and the longer wait (the shell's
// variables win over selfhost/.env for this start only).
docker([...compose, "up", "-d", "--wait", "api"]);

console.log(`\n== Resume readings by ${MODEL} against the answer keys`);
docker([...compose, "exec", "-T", "api", ".venv/bin/python", "-m", "app.scripts.reading_score",
  "--set", "data/reading_set_personas", "--misses"]);

console.log(`\n== Upload, fill and draft for each person, read by ${MODEL}`);
execFileSync(process.execPath, [path.join(here, "personas.mjs")], {
  stdio: "inherit",
  env: { ...process.env, DRAFTS: "1", REPORT: process.env.REPORT || path.join(os.tmpdir(), "hireloop-ollama-personas.json") },
});
console.log(`\nThe API still uses ${MODEL}. Run "docker compose -f selfhost/docker-compose.yml up -d api" to go back to selfhost/.env's settings.`);
