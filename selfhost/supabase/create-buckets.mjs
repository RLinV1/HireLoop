// One-shot: makes the private Storage buckets HireLoop uses, if missing.
// Run by the `supabase-buckets` service in selfhost/docker-compose.yml after
// Storage is healthy. Bucket names come from backend/app: Resume
// (services/stored_files.py), Avatar (routers/avatars.py) and ApplyEngine
// (services/engine_builds.py). All private: the API reads them with the
// service-role key and hands out signed URLs.
const STORAGE_URL = process.env.STORAGE_URL ?? "http://storage:5000";
const KEY = process.env.SERVICE_ROLE_KEY;
const BUCKETS = (process.env.BUCKETS ?? "Resume,Avatar,ApplyEngine").split(",").map((b) => b.trim()).filter(Boolean);

if (!KEY) {
  console.error("SERVICE_ROLE_KEY is not set");
  process.exit(1);
}

const headers = { Authorization: `Bearer ${KEY}`, apikey: KEY, "Content-Type": "application/json" };

const existing = await fetch(`${STORAGE_URL}/bucket`, { headers });
if (!existing.ok) {
  console.error(`Listing buckets failed: ${existing.status} ${await existing.text()}`);
  process.exit(1);
}
const have = new Set((await existing.json()).map((b) => b.id));

for (const id of BUCKETS) {
  if (have.has(id)) {
    console.log(`bucket ${id}: exists`);
    continue;
  }
  const res = await fetch(`${STORAGE_URL}/bucket`, {
    method: "POST",
    headers,
    body: JSON.stringify({ id, name: id, public: false }),
  });
  if (!res.ok) {
    console.error(`bucket ${id}: create failed: ${res.status} ${await res.text()}`);
    process.exit(1);
  }
  console.log(`bucket ${id}: created`);
}
