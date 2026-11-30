// Tuunup library builder. Runs on your computer only, never on the live site.
//
//   npm run build-library -- --make Honda --model Civic --years 2006-2011
//   npm run build-library -- --all                      (every seed car, 2008-2020)
//
// Options:
//   --dry-run       do everything except save to Supabase (writes a preview file instead)
//   --no-ai         skip the Claude step (placeholder wording; implies --dry-run)
//   --refresh-data  download fresh NHTSA bulk files first (do this monthly)
//
// Needs .env.local with NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ANTHROPIC_API_KEY.

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SEED, SEED_YEARS, findSeed, type SeedVehicle } from "./library/vehicles";
import { buildSubset, fetchRecalls, loadSubset } from "./library/nhtsa";
import { buildYearEvidence, MIN_COMPLAINTS } from "./library/evidence";
import { MODEL, placeholderWording, writeWording, type IssueWording } from "./library/wording";
import { causesFireOrCrash, urgencyOf } from "./library/urgency";
import { adminClient, upsertIssues, upsertVehicle, type IssueRow } from "./library/db";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

// Opus 5.5 list prices, US$ per million tokens. Used only for the cost estimate printed at the end.
const PRICE_IN = 4, PRICE_OUT = 20;
const BADGE = { 1: "REPLACE NOW", 2: "PLAN FOR IT", 3: "WATCH IT  " } as const;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

function parseYears(s: string | undefined): number[] {
  if (!s) return range(SEED_YEARS.start, SEED_YEARS.end);
  const m = s.match(/^(\d{4})(?:-(\d{4}))?$/);
  if (!m) throw new Error(`--years must look like 2010 or 2006-2011, got "${s}"`);
  const a = +m[1], b = m[2] ? +m[2] : a;
  if (b < a) throw new Error("--years end is before start");
  return range(a, b);
}
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

async function main() {
  const noAi = flag("no-ai");
  const dryRun = flag("dry-run") || noAi;

  let vehicles: SeedVehicle[];
  if (flag("all")) vehicles = SEED;
  else {
    const make = arg("make"), model = arg("model");
    if (!make || !model) throw new Error("Give --make and --model (or --all). Example: --make Honda --model Civic --years 2006-2011");
    const v = findSeed(make, model);
    if (!v) throw new Error(`${make} ${model} is not in the seed list (scripts/library/vehicles.ts). Add it there first.`);
    vehicles = [v];
  }
  const years = parseYears(arg("years"));

  if (!noAi && !process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is missing from .env.local (or use --no-ai for a test run)");
  const claude = noAi ? null : new Anthropic();
  const db = dryRun ? null : adminClient();

  await buildSubset(flag("refresh-data"));

  let tokensIn = 0, tokensOut = 0, saved = 0;
  const previewDir = path.resolve(".cache/preview");
  fs.mkdirSync(previewDir, { recursive: true });

  for (const v of vehicles) {
    const name = `${v.make} ${v.model}`;
    console.log(`\n=== ${name} ===`);
    const data = loadSubset(v);
    const modelId = db ? await upsertVehicle(db, v) : null;

    for (const year of years) {
      const recalls = await fetchRecalls(v, year);
      const ev = buildYearEvidence(year, data.complaints, data.bulletins, recalls);
      if (!ev.candidates.length) { console.log(`${year}: no issues with enough evidence, skipped`); continue; }

      let wording: IssueWording[];
      if (claude) {
        const r = await writeWording(claude, `${year} ${name}`, ev);
        wording = r.issues;
        tokensIn += r.inputTokens;
        tokensOut += r.outputTokens;
      } else wording = placeholderWording(ev);

      const rows: IssueRow[] = [];
      for (const c of ev.candidates) {
        const w = wording.find((x) => x.component === c.component)!;
        const fromComplaints = {
          complaint_count: c.complaintCount,
          crash_or_fire: causesFireOrCrash(c, w.causes_crash_or_fire),
          miles_low: c.milesLow,
          miles_high: c.milesHigh,
          miles_reported: c.milesReported,
          towed_count: c.towedCount,
        };
        const none = { complaint_count: 0, crash_or_fire: false, miles_low: null, miles_high: null, miles_reported: 0, towed_count: 0 };

        // A recall is always its own entry ("free fix at the dealer"), kept apart from
        // complaint-driven issues so a recall never makes a different failure look urgent.
        if (c.recalls.length) {
          rows.push({
            year,
            nhtsa_component: `${c.component} (RECALL)`,
            title: w.recall_title,
            part_name: w.recall_part_name,
            symptom: w.recall_symptom,
            urgency: 1,
            ...(w.complaints_match_recall ? fromComplaints : none),
            has_recall: true,
            recall_campaigns: c.recalls.map((r) => r.campaign),
            tsb_numbers: w.complaints_match_recall ? w.related_bulletins : [],
            strands_driver: c.recalls.some((r) => r.parkIt) || (w.complaints_match_recall && w.strands_driver),
            diy_friendly: false,
            sort_order: 0,
          });
        }
        if (!w.include || w.complaints_match_recall || c.complaintCount < MIN_COMPLAINTS) continue;
        rows.push({
          year,
          nhtsa_component: c.component,
          title: w.title,
          part_name: w.part_name,
          symptom: w.symptom,
          urgency: urgencyOf({ isRecall: false, c, crashOrFire: fromComplaints.crash_or_fire, strands: w.strands_driver, bulletins: w.related_bulletins.length }),
          ...fromComplaints,
          has_recall: false,
          recall_campaigns: [],
          tsb_numbers: w.related_bulletins,
          strands_driver: w.strands_driver,
          diy_friendly: w.diy_friendly,
          sort_order: 0,
        });
      }
      rows.sort((a, b) => a.urgency - b.urgency || b.complaint_count - a.complaint_count);
      rows.forEach((r, i) => (r.sort_order = i + 1));

      const file = path.join(previewDir, `${v.nhtsaMake.toLowerCase()}-${v.slug}-${year}.json`);
      fs.writeFileSync(file, JSON.stringify({ vehicle: `${year} ${name}`, totalComplaints: ev.totalComplaints, issues: rows }, null, 2));

      console.log(`${year}: ${ev.totalComplaints} complaints, ${recalls.length} recalls -> ${rows.length} issues${rows.length < 3 ? " (under 3: page will be noindex)" : ""}`);
      for (const r of rows) {
        const extra = [
          r.has_recall ? `recall ${r.recall_campaigns.join(",")}` : "",
          r.tsb_numbers.length ? `${r.tsb_numbers.length} bulletin(s)` : "",
          r.miles_low ? `${r.miles_low.toLocaleString("en-US")}-${r.miles_high!.toLocaleString("en-US")} mi` : "",
        ].filter(Boolean).join(" · ");
        console.log(`   ${BADGE[r.urgency]}  ${String(r.complaint_count).padStart(4)}  ${r.title}${extra ? `  (${extra})` : ""}`);
      }

      if (db && modelId) {
        const stale = await upsertIssues(db, modelId, year, rows);
        saved += rows.length;
        if (stale.length) console.log(`   note: no longer in the top list, left in place for review: ${stale.join(", ")}`);
      }
    }
  }

  console.log(`\nDone. ${dryRun ? "Dry run: nothing saved. Previews in .cache/preview/" : `${saved} issues saved to Supabase.`}`);
  if (claude) {
    const cost = (tokensIn * PRICE_IN + tokensOut * PRICE_OUT) / 1_000_000;
    console.log(`Claude (${MODEL}): ${tokensIn.toLocaleString()} input + ${tokensOut.toLocaleString()} output tokens, about $${cost.toFixed(2)}.`);
  }
}

main().catch((e) => {
  console.error(`\nStopped: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
