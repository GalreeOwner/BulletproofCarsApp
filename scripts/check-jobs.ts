// Checks the repair job catalogue (scripts/library/jobs.ts) against every problem on the live
// site. Read-only: it uses the public read key, writes nothing and costs nothing.
//
//   npm run check-jobs            how many problems get a job, by difficulty level
//   npm run check-jobs -- miss    the part names no job recognises, biggest first
//   npm run check-jobs -- jobs    every job with the part names it caught (read this after
//                                 changing a pattern: a wrong match is worse than none)

import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { JOBS, matchJob } from "./library/jobs";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

type Row = { part_name: string; complaint_count: number };

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local");
  const db = createClient(url, key);

  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("issues").select("part_name, complaint_count").range(from, from + 999);
    if (error) throw new Error(`read issues failed: ${error.message}`);
    rows.push(...(data as Row[]));
    if (data.length < 1000) break;
  }

  const caught = new Map<string, Map<string, number>>();
  const missed = new Map<string, number>();
  const levels: Record<string, number> = {};
  let matched = 0;
  for (const r of rows) {
    const part = r.part_name.toLowerCase();
    const job = matchJob(part);
    if (!job) {
      missed.set(part, (missed.get(part) ?? 0) + r.complaint_count);
      continue;
    }
    matched++;
    levels[job.difficulty] = (levels[job.difficulty] ?? 0) + 1;
    const parts = caught.get(job.slug) ?? new Map<string, number>();
    parts.set(part, (parts.get(part) ?? 0) + r.complaint_count);
    caught.set(job.slug, parts);
  }

  const pct = (n: number) => `${((100 * n) / Math.max(1, rows.length)).toFixed(1)}%`;
  console.log(`${matched} of ${rows.length} problems get a job (${pct(matched)}). ${JOBS.length} jobs, ${caught.size} in use.`);
  for (const [level, n] of Object.entries(levels)) console.log(`  ${level.padEnd(13)} ${n}`);
  const unused = JOBS.filter((j) => !caught.has(j.slug)).map((j) => j.slug);
  if (unused.length) console.log(`Not used by any live car yet: ${unused.join(", ")}`);

  const byCount = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  const mode = process.argv[2];
  if (mode === "miss") {
    console.log("\nNo job (complaints, part name):");
    for (const [part, n] of byCount(missed).slice(0, 100)) console.log(`  ${String(n).padStart(5)}  ${part}`);
  }
  if (mode === "jobs") {
    for (const j of JOBS) {
      const parts = caught.get(j.slug);
      if (!parts) continue;
      console.log(`\n${j.slug} [${j.difficulty}], ${parts.size} part names:`);
      for (const [part] of byCount(parts).slice(0, 15)) console.log(`  ${part}`);
    }
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
