// Reads the car library for the public pages. Public read key only: the site can read, never write.
// Pages are built ahead of time and refreshed daily, so these run at build time, not per visitor.

import { cache } from "react";
import { supabase } from "@/lib/supabaseClient";

export type Make = { id: string; name: string; slug: string };
export type Model = { id: string; make_id: string; name: string; slug: string };
export type Generation = { id: string; model_id: string; name: string; year_start: number; year_end: number };
export type Issue = {
  id: string;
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
  towed_count: number;
  sort_order: number;
  updated_at: string;
  /** The repair job its part name matched (scripts/library/jobs.ts), or null when none did. */
  job: RepairJob | null;
};

export type Difficulty = "diy_easy" | "diy_moderate" | "professional" | "pro_safety";
export type RepairJob = { title: string; difficulty: Difficulty; time_minutes_low: number; time_minutes_high: number; tools: string };

/** A model with the years that have a page, and how many issues each year lists. */
export type ModelEntry = { make: Make; model: Model; years: { year: number; issues: number; recalls: number; reports: number; updated: string }[] };

/** A page is indexed (and offered in the picker) only with at least this many complaint-based issues. */
export const MIN_ISSUES_TO_INDEX = 3;

function fail(what: string, message: string): never {
  throw new Error(`Could not load ${what}: ${message}`);
}

// Supabase returns at most 1,000 rows per request, so read in pages.
async function allRows<T>(what: string, page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) fail(what, error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** Every make and model with its years. Small (one row per model-year), used by the picker and index pages. */
export const getCatalog = cache(async (): Promise<ModelEntry[]> => {
  const [makes, models, rows] = await Promise.all([
    allRows<Make>("makes", (a, b) => supabase.from("makes").select("id, name, slug").order("name").range(a, b)),
    allRows<Model>("models", (a, b) => supabase.from("models").select("id, make_id, name, slug").order("name").range(a, b)),
    allRows<{ model_id: string; year: number; has_recall: boolean; complaint_count: number; updated_at: string }>("issues", (a, b) =>
      supabase.from("issues").select("model_id, year, has_recall, complaint_count, updated_at").order("id").range(a, b)),
  ]);
  const makeById = new Map(makes.map((m) => [m.id, m]));
  const counts = new Map<string, Map<number, { issues: number; recalls: number; reports: number; updated: string }>>();
  for (const r of rows) {
    const byYear = counts.get(r.model_id) ?? new Map();
    const c = byYear.get(r.year) ?? { issues: 0, recalls: 0, reports: 0, updated: r.updated_at };
    if (r.has_recall) c.recalls++; else { c.issues++; c.reports += r.complaint_count; }
    if (r.updated_at > c.updated) c.updated = r.updated_at; // the page's latest change, for the sitemap
    byYear.set(r.year, c);
    counts.set(r.model_id, byYear);
  }
  return models
    .filter((m) => makeById.has(m.make_id) && counts.has(m.id))
    .map((m) => ({
      make: makeById.get(m.make_id)!,
      model: m,
      years: [...counts.get(m.id)!.entries()].map(([year, c]) => ({ year, ...c })).sort((a, b) => a.year - b.year),
    }))
    .sort((a, b) => a.make.name.localeCompare(b.make.name) || a.model.name.localeCompare(b.model.name));
});

export async function findModel(makeSlug: string, modelSlug: string): Promise<ModelEntry | null> {
  const catalog = await getCatalog();
  return catalog.find((e) => e.make.slug === makeSlug && e.model.slug === modelSlug) ?? null;
}

export const getGenerations = cache(async (modelId: string): Promise<Generation[]> => {
  const { data, error } = await supabase.from("generations").select("id, model_id, name, year_start, year_end").eq("model_id", modelId).order("year_start");
  if (error) fail("generations", error.message);
  return data ?? [];
});

export const getIssues = cache(async (modelId: string, year: number): Promise<Issue[]> => {
  const { data, error } = await supabase
    .from("issues")
    .select("id, year, nhtsa_component, title, part_name, symptom, urgency, complaint_count, has_recall, recall_campaigns, tsb_numbers, crash_or_fire, strands_driver, diy_friendly, miles_low, miles_high, towed_count, sort_order, updated_at, issue_jobs(sort_order, jobs(title, difficulty, time_minutes_low, time_minutes_high, tools))")
    .eq("model_id", modelId)
    .eq("year", year)
    .order("sort_order");
  if (error) fail("issues", error.message);
  type Row = Omit<Issue, "job"> & { issue_jobs: { sort_order: number; jobs: RepairJob | null }[] | null };
  return ((data ?? []) as unknown as Row[]).map(({ issue_jobs, ...i }) => ({
    ...i,
    job: [...(issue_jobs ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.jobs ?? null,
  }));
});

/** A part the carmaker agreed to cover for longer. Source of truth: scripts/library/warranties.ts. */
export type Warranty = {
  slug: string;
  part: string;
  covers: string;
  conditions: string | null;
  years: number | null;
  miles: number | null;
  pays_percent: number;
  source_url: string;
  /** The listed problem this pays for, if there is one. */
  issue_id: string | null;
};

/**
 * Extended warranties a car of this year could still have. The clock starts when the car was first
 * sold, which we don't know, so one is dropped only once the whole calendar year of its end has passed.
 */
export const getWarranties = cache(async (modelId: string, year: number): Promise<Warranty[]> => {
  const { data, error } = await supabase
    .from("warranty_extension_years")
    .select("issue_id, warranty_extensions(slug, part, covers, conditions, years, miles, pays_percent, source_url)")
    .eq("model_id", modelId)
    .eq("year", year);
  if (error) fail("extended warranties", error.message);
  type Row = { issue_id: string | null; warranty_extensions: Omit<Warranty, "issue_id"> };
  const thisYear = new Date().getFullYear();
  return ((data ?? []) as unknown as Row[])
    .map(({ issue_id, warranty_extensions: w }) => ({ ...w, issue_id }))
    .filter((w) => w.years === null || year + Math.ceil(w.years) >= thisYear)
    .sort((a, b) => a.part.localeCompare(b.part) || a.slug.localeCompare(b.slug));
});

/** "10 years or 120,000 miles, whichever comes first", "15 years at any mileage", "the life of the car". */
export function warrantyTerm(w: Pick<Warranty, "years" | "miles">): string {
  if (w.years === null) return "the life of the car";
  return `${w.years} years ${w.miles ? `or ${miles(w.miles)} miles, whichever comes first` : "at any mileage"}`;
}

/** "DIY: easy", "Pro only: safety". The levels are defined in scripts/library/jobs.ts. */
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  diy_easy: "DIY: easy",
  diy_moderate: "DIY: moderate",
  professional: "Professional",
  pro_safety: "Pro only: safety",
};

/** "15–45 min", "30 min–3 hrs", "1–3 hrs", "15–40 hrs". */
export function repairTime(lo: number, hi: number): string {
  const hrs = (m: number) => String(Math.round((m / 60) * 2) / 2);
  if (hi <= 90) return `${lo}–${hi} min`;
  if (lo < 60) return `${lo} min–${hrs(hi)} hrs`;
  return `${hrs(lo)}–${hrs(hi)} hrs`;
}

/** Every problem row for one model, all years: used to rank years and find the problems shared across them. */
export const getModelProblems = cache(async (modelId: string) => {
  const { data, error } = await supabase
    .from("issues")
    .select("year, title, complaint_count, has_recall")
    .eq("model_id", modelId)
    .eq("has_recall", false);
  if (error) fail("model problems", error.message);
  return (data ?? []) as { year: number; title: string; complaint_count: number; has_recall: boolean }[];
});

// NHTSA's complaint categories, in the words people search with ("Civic transmission problems").
const SYSTEMS: Record<string, string> = {
  "ENGINE AND ENGINE COOLING": "Engine and cooling",
  "POWER TRAIN": "Transmission",
  "ELECTRICAL SYSTEM": "Electrical",
  "STRUCTURE": "Body",
  "VISIBILITY": "Windows, wipers and defrost",
  "VEHICLE SPEED CONTROL": "Acceleration and cruise control",
  "STEERING": "Steering",
  "SUSPENSION": "Suspension",
  "AIR BAGS": "Airbags",
  "SERVICE BRAKES": "Brakes",
  "EXTERIOR LIGHTING": "Lighting",
  "INTERIOR LIGHTING": "Interior lighting",
  "WHEELS": "Wheels and hubs",
  "SEAT BELTS": "Seat belts",
  "FUEL SYSTEM": "Fuel system",
  "ELECTRONIC STABILITY CONTROL (ESC)": "Stability control",
  "SEATS": "Seats",
  "FORWARD COLLISION AVOIDANCE": "Collision warning and auto braking",
  "LATCHES/LOCKS/LINKAGES": "Doors, locks and latches",
  "BACK OVER PREVENTION": "Backup camera",
  "EQUIPMENT": "Equipment",
  "LANE DEPARTURE": "Lane assist",
};
/** The system a problem belongs to, from its row key ("POWER TRAIN + ENGINE : stall" → "Transmission"). */
export const systemOf = (nhtsaComponent: string) => {
  const first = nhtsaComponent.split(" : ")[0].split(" + ")[0].trim();
  return SYSTEMS[first] ?? first.charAt(0) + first.slice(1).toLowerCase();
};

export const vehicleName = (e: ModelEntry, year?: number) => `${year ? `${year} ` : ""}${e.make.name} ${e.model.name}`;
export const carPath = (e: ModelEntry, year?: number) => `/${e.make.slug}/${e.model.slug}${year ? `/${year}` : ""}`;
export const miles = (n: number) => n.toLocaleString("en-US");
