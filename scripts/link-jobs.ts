// Writes the repair job catalogue to Supabase and links every saved problem to its job.
// No AI, no API cost. The builder does the same for the cars it saves, so run this only after
// changing scripts/library/jobs.ts (check the change first with `npm run check-jobs -- jobs`).
//
//   npm run link-jobs
//
// Needs .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local only).

import fs from "node:fs";
import { adminClient, linkJobs, saveJobs } from "./library/db";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  const db = adminClient();
  const jobIds = await saveJobs(db);
  console.log(`${jobIds.size} repair jobs saved.`);

  const issues: { id: string; part_name: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("issues").select("id, part_name").order("id").range(from, from + 999);
    if (error) throw new Error(`read issues failed: ${error.message}`);
    issues.push(...data);
    if (data.length < 1000) break;
  }
  const linked = await linkJobs(db, issues, jobIds);
  console.log(`${linked} of ${issues.length} problems linked to a job.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
