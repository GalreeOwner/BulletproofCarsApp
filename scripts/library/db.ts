// Writes to Supabase with the service role key (local only, from .env.local).
// Every write is an upsert on a unique key, so re-running updates rows instead of duplicating them.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SeedVehicle } from "./vehicles";
import { slugify } from "./vehicles";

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

/** Saves one model year's issues. Returns components already in the database that this run no longer lists. */
export async function upsertIssues(db: SupabaseClient, modelId: string, year: number, rows: IssueRow[]): Promise<string[]> {
  if (rows.length) {
    await must(
      db.from("issues")
        .upsert(rows.map((r) => ({ ...r, model_id: modelId, updated_at: new Date().toISOString() })), { onConflict: "model_id,year,nhtsa_component" })
        .select("id"),
      `save issues for ${year}`,
    );
  }
  const existing = await must(
    db.from("issues").select("nhtsa_component").eq("model_id", modelId).eq("year", year),
    `read issues for ${year}`,
  );
  const now = new Set(rows.map((r) => r.nhtsa_component));
  return (existing as { nhtsa_component: string }[]).map((e) => e.nhtsa_component).filter((c) => !now.has(c));
}
