// Writes to Supabase with the service role key (local only, from .env.local).
// Every write is an upsert on a unique key, so re-running updates rows instead of duplicating them.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SeedVehicle } from "./vehicles";
import { slugify } from "./vehicles";
import { JOBS, matchJob } from "./jobs";

export type IssueRow = {
  year: number;
  nhtsa_component: string;
  title: string;
  part_name: string;
  symptom: string;
  urgency: 1 | 2 | 3;
  complaint_count: number;
  has_recall: boolean;
  recall_campaigns: string[];
  tsb_numbers: string[];
  crash_or_fire: boolean;
  strands_driver: boolean;
  diy_friendly: boolean;
  miles_low: number | null;
  miles_high: number | null;
  miles_reported: number;
  towed_count: number;
  sort_order: number;
};

export function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error || data === null || data === undefined) throw new Error(`Supabase: ${what} failed: ${error?.message ?? "no data"}`);
  return data as NonNullable<T>;
}

/** Makes sure the make, model and generations exist; returns the model id. */
export async function upsertVehicle(db: SupabaseClient, v: SeedVehicle): Promise<string> {
  const make = await must<{ id: string }>(
    db.from("makes").upsert({ name: v.make, slug: slugify(v.make) }, { onConflict: "slug" }).select("id").single(),
    `save make ${v.make}`,
  );
  const model = await must<{ id: string }>(
    db.from("models").upsert({ make_id: make.id, name: v.model, slug: v.slug }, { onConflict: "make_id,slug" }).select("id").single(),
    `save model ${v.model}`,
  );
  await must(
    db.from("generations")
      .upsert(v.generations.map((g) => ({ model_id: model.id, name: g.name, year_start: g.start, year_end: g.end })), { onConflict: "model_id,name" })
      .select("id"),
    `save generations for ${v.model}`,
  );
  return model.id as string;
}

/** Writes the repair job catalogue (scripts/library/jobs.ts); returns job ids by slug. */
export async function saveJobs(db: SupabaseClient): Promise<Map<string, string>> {
  const saved = await must<{ id: string; slug: string }[]>(
    db.from("jobs")
      .upsert(
        JOBS.map((j) => ({
          slug: j.slug,
          title: j.title,
          difficulty: j.difficulty,
          time_minutes_low: j.minutes[0],
          time_minutes_high: j.minutes[1],
          tools: j.tools,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: "slug" },
      )
      .select("id, slug"),
    "save repair jobs",
  );
  return new Map(saved.map((j) => [j.slug, j.id]));
}

/**
 * Links each issue to the job its part name matches, replacing any earlier link. Worked out
 * fresh on every save, so a reworded part name always ends up on the right job. Issues no job
 * recognises are left with no link (the page then shows no rating).
 */
export async function linkJobs(db: SupabaseClient, issues: { id: string; part_name: string }[], jobIds: Map<string, string>): Promise<number> {
  let linked = 0;
  for (let k = 0; k < issues.length; k += 200) {
    const chunk = issues.slice(k, k + 200);
    const { error } = await db.from("issue_jobs").delete().in("issue_id", chunk.map((i) => i.id));
    if (error) throw new Error(`Supabase: clear job links failed: ${error.message}`);
    const links = chunk.flatMap((i) => {
      const jobId = jobIds.get(matchJob(i.part_name)?.slug ?? "");
      return jobId ? [{ issue_id: i.id, job_id: jobId, sort_order: 0 }] : [];
    });
    if (links.length) {
      const { error: e } = await db.from("issue_jobs").insert(links);
      if (e) throw new Error(`Supabase: save job links failed: ${e.message}`);
    }
    linked += links.length;
  }
  return linked;
}

// Anything hand-made that hangs off an issue. An issue with any of these is never deleted automatically.
// issue_jobs is not on the list: job links are worked out automatically on every save (linkJobs).
const LINKED = ["issue_parts", "issue_sources"] as const;

/**
 * Saves one model year's issues and links each to its repair job. Rows from an earlier run that
 * this run no longer lists (because issues were merged or dropped) are removed, unless parts or
 * source links have been attached to them by hand. Those are kept and returned for review.
 */
export async function saveYear(db: SupabaseClient, modelId: string, year: number, rows: IssueRow[], jobIds: Map<string, string>): Promise<string[]> {
  if (rows.length) {
    const saved = await must<{ id: string; part_name: string }[]>(
      db.from("issues")
        .upsert(rows.map((r) => ({ ...r, model_id: modelId, updated_at: new Date().toISOString() })), { onConflict: "model_id,year,nhtsa_component" })
        .select("id, part_name"),
      `save issues for ${year}`,
    );
    await linkJobs(db, saved, jobIds);
  }
  const existing = await must<{ id: string; nhtsa_component: string }[]>(
    db.from("issues").select("id, nhtsa_component").eq("model_id", modelId).eq("year", year),
    `read issues for ${year}`,
  );
  const now = new Set(rows.map((r) => r.nhtsa_component));
  const stale = existing.filter((e) => !now.has(e.nhtsa_component));
  if (!stale.length) return [];

  const linked = new Set<string>();
  for (const table of LINKED) {
    const hits = await must<{ issue_id: string }[]>(
      db.from(table).select("issue_id").in("issue_id", stale.map((s) => s.id)),
      `check ${table} for ${year}`,
    );
    hits.forEach((h) => linked.add(h.issue_id));
  }
  const removable = stale.filter((s) => !linked.has(s.id)).map((s) => s.id);
  if (removable.length) {
    const { error } = await db.from("issues").delete().in("id", removable);
    if (error) throw new Error(`Supabase: remove old issues for ${year} failed: ${error.message}`);
  }
  return stale.filter((s) => linked.has(s.id)).map((s) => s.nhtsa_component);
}
