// Writes the extended warranty list (scripts/library/warranties.ts) to Supabase and links each
// program to the problems it pays for. No AI, no API cost. Run it after changing that file, and
// after every library refresh (a refresh can replace problem rows, which drops their links).
//
//   npm run load-warranties -- --dry-run    read-only: prints every match so it can be checked
//   npm run load-warranties
//
// Needs .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local only).

import fs from "node:fs";
import { adminClient } from "./library/db";
import { CHECKED_ON, DOCS, WARRANTIES, yearsOf } from "./library/warranties";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
const dryRun = process.argv.includes("--dry-run");

async function ok<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`Supabase: ${what} failed: ${error.message}`);
  return data as T;
}

async function main() {
  const db = adminClient();
  if (new Set(WARRANTIES.map((w) => w.slug)).size !== WARRANTIES.length) throw new Error("Two warranties share a slug.");

  const makes = await ok<{ id: string; slug: string }[]>(db.from("makes").select("id, slug"), "read makes");
  const models = await ok<{ id: string; slug: string; make_id: string }[]>(db.from("models").select("id, slug, make_id"), "read models");
  const makeSlug = new Map(makes.map((m) => [m.id, m.slug]));
  const modelId = new Map(models.map((m) => [`${makeSlug.get(m.make_id)}/${m.slug}`, m.id]));

  const rows: { slug: string; model_id: string; year: number; issue_id: string | null }[] = [];
  let tagged = 0;
  for (const w of WARRANTIES) {
    const matches = new Map<string, number>();
    for (const [car, span] of Object.entries(w.cars)) {
      const id = modelId.get(car);
      if (!id) throw new Error(`${w.slug}: no car called ${car}`);
      const years = yearsOf(span);
      const issues = await ok<{ id: string; year: number; title: string; part_name: string }[]>(
        db.from("issues").select("id, year, title, part_name").eq("model_id", id).in("year", years).eq("has_recall", false).order("complaint_count", { ascending: false }),
        `read problems for ${car}`,
      );
      for (const year of years) {
        // One problem per program and year: the most reported one that matches.
        const hit = issues.find((i) => i.year === year && w.match.test(`${i.title} | ${i.part_name}`));
        if (hit) {
          tagged++;
          const key = `${hit.title} | ${hit.part_name}`;
          matches.set(key, (matches.get(key) ?? 0) + 1);
        }
        rows.push({ slug: w.slug, model_id: id, year, issue_id: hit?.id ?? null });
      }
    }
    if (dryRun) console.log(`${w.slug}${[...matches].map(([m, n]) => `\n    ${n}x ${m}`).join("") || "\n    (no listed problem)"}`);
  }
  console.log(`${WARRANTIES.length} programs, ${rows.length} car years, ${tagged} matched to a listed problem.`);
  if (dryRun) return;

  const saved = await ok<{ id: string; slug: string }[]>(
    db.from("warranty_extensions").upsert(
      WARRANTIES.map((w) => ({
        slug: w.slug, part: w.part, covers: w.covers, conditions: w.only ?? null, years: w.years, miles: w.miles,
        pays_percent: w.pays ?? 100, source_url: DOCS + w.doc, checked_on: CHECKED_ON,
      })),
      { onConflict: "slug" },
    ).select("id, slug"),
    "save programs",
  );
  const idOf = new Map(saved.map((s) => [s.slug, s.id]));
  // The file is the source of truth: a program taken out of it comes off the site, along with its years.
  const keep = `(${saved.map((s) => s.id).join(",")})`;
  await ok(db.from("warranty_extensions").delete().not("id", "in", keep), "remove dropped programs");
  await ok(db.from("warranty_extension_years").delete().in("extension_id", saved.map((s) => s.id)), "clear car years");
  for (let k = 0; k < rows.length; k += 500) {
    const chunk = rows.slice(k, k + 500).map(({ slug, ...r }) => ({ ...r, extension_id: idOf.get(slug)! }));
    await ok(db.from("warranty_extension_years").insert(chunk), "save car years");
  }
  console.log("Saved.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
