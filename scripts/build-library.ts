// Tuunup library builder. Runs on your computer only, never on the live site.
//
//   npm run build-library -- --make Honda --model Civic --years 2006-2011
//   npm run build-library -- --all --no-ai              (every car in catalog.ts, 2000-2025: free test run)
//
// Claude writes the wording once per GENERATION (years that share a design), and every year
// of that generation gets the same issue list with its own complaint counts.
// By default the work goes through Claude's batch service: half price, answers usually within
// the hour (up to 24h). Leave the window open; if it closes, run again with --resume.
//
// Options:
//   --ai opus|sonnet|haiku  which Claude model writes the wording (default opus)
//   --excerpts 9      owner excerpts sent per component (default 18; fewer = cheaper)
//   --effort low|medium|high  how hard Claude thinks (default medium; thinking is billed as output)
//   --count-tokens    free: measure each request's size and print what the run would cost, send nothing
//   --skip civic,camry  with --all: leave these cars out (by URL name)
//   --only civic,camry  with --all: build just these cars (by URL name)
//   --years 2000-2007,2021-2025  one or more year ranges, comma-separated (works with --all too)
//   --now             skip the batch service: full price, answers right away
//   --resume          pick up the last batch after the window was closed (add --ai sonnet for a Sonnet batch)
//   --dry-run         do everything except save to Supabase (writes preview files instead)
//   --no-ai           skip the Claude step (placeholder wording; implies --dry-run)
//   --refresh-data    download fresh NHTSA bulk files and recalls first (do this monthly)
//   --yes             allow a paid run bigger than MAX_UNCONFIRMED generations (Sam approves each one)
//
// Needs .env.local with NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ANTHROPIC_API_KEY.

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SEED, SEED_YEARS, findSeed, type Generation, type SeedVehicle } from "./library/vehicles";
import { buildSubset, fetchRecalls, loadSubset, RECALL_CACHE, type Complaint, type Recall } from "./library/nhtsa";
import { buildGenerationEvidence, MIN_COMPLAINTS, SAMPLE_TEXTS, statsOf } from "./library/evidence";
import { costOf, MODELS, placeholderWording, readWording, wordingRequest, type Effort, type GenWording, type IssueWording, type ModelKey } from "./library/wording";
import { causesFireOrCrash, recallUrgency, urgencyOf } from "./library/urgency";
import { adminClient, saveJobs, saveYear, upsertVehicle, type IssueRow } from "./library/db";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

const BADGE = { 1: "REPLACE NOW", 2: "PLAN FOR IT", 3: "WATCH IT  " } as const;
const BATCH_DIR = path.resolve(".cache/batches");
const lastBatchFile = (ai: ModelKey) => path.join(BATCH_DIR, `last-${ai}.json`);
const POLL_MS = 30_000;

type Options = { all: boolean; skip?: string; only?: string; make?: string; model?: string; years?: string; ai: ModelKey; excerpts: number; effort: Effort; countOnly: boolean; now: boolean; dryRun: boolean; noAi: boolean; refresh: boolean; yes: boolean };

// The catalogue holds about 900 generations, so a bare --all would spend roughly $100. Any paid run
// bigger than this stops and says what it would cost, unless --yes is given (Sam, 13 Dec 2026).
const MAX_UNCONFIRMED = 60;
// Batch price per generation, measured: Sonnet on the 7 Dec 2026 run; Haiku at high effort in the
// Stage 3 tests (15 Dec 2026), about 50,000 output tokens of thinking and answer each. Opus is a guess.
const ROUGH_COST_PER_GENERATION: Record<ModelKey, number> = { opus: 0.25, sonnet: 0.12, haiku: 0.025 };
type Job = { v: SeedVehicle; gen: Generation; ev: ReturnType<typeof buildGenerationEvidence>; rowYears: number[]; name: string };

function readOptions(): Options & { resume: boolean } {
  const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : undefined; };
  const flag = (n: string) => process.argv.includes(`--${n}`);
  const ai = (arg("ai") ?? "opus") as ModelKey;
  if (!MODELS[ai]) throw new Error(`--ai must be ${Object.keys(MODELS).join(" or ")}`);
  const noAi = flag("no-ai");
  const excerpts = Number(arg("excerpts") ?? SAMPLE_TEXTS);
  if (!Number.isInteger(excerpts) || excerpts < 3 || excerpts > 30) throw new Error("--excerpts must be a whole number from 3 to 30");
  const effort = (arg("effort") ?? "medium") as Effort;
  if (!["low", "medium", "high"].includes(effort)) throw new Error("--effort must be low, medium or high");
  return {
    all: flag("all"), skip: arg("skip"), only: arg("only"), make: arg("make"), model: arg("model"), years: arg("years"), ai, excerpts, effort, countOnly: flag("count-tokens"),
    now: flag("now"), noAi, dryRun: flag("dry-run") || noAi, refresh: flag("refresh-data"), resume: flag("resume"), yes: flag("yes"),
  };
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
function parseYears(s: string | undefined): number[] {
  if (!s) return range(SEED_YEARS.start, SEED_YEARS.end);
  return s.split(",").flatMap((part) => {
    const m = part.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!m) throw new Error(`--years must look like 2010, 2006-2011 or 2000-2007,2021-2025, got "${s}"`);
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (b < a) throw new Error("--years end is before start");
    return range(a, b);
  });
}

async function buildJobs(o: Options): Promise<Job[]> {
  let vehicles: SeedVehicle[];
  if (o.all) {
    const list = (s?: string) => new Set((s ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
    const skip = list(o.skip), only = list(o.only);
    const unknown = [...only].filter((s) => !SEED.some((v) => v.slug === s));
    if (unknown.length) throw new Error(`--only: not in the seed list: ${unknown.join(", ")}`);
    vehicles = SEED.filter((v) => !skip.has(v.slug) && (!only.size || only.has(v.slug)));
  }
  else {
    if (!o.make || !o.model) throw new Error("Give --make and --model (or --all). Example: --make Honda --model Civic --years 2006-2011");
    const v = findSeed(o.make, o.model);
    if (!v) throw new Error(`${o.make} ${o.model} is not in the seed list (scripts/library/vehicles.ts). Add it there first.`);
    vehicles = [v];
  }
  const wanted = new Set(parseYears(o.years));
  const thisYear = new Date().getFullYear();

  const jobs: Job[] = [];
  for (const v of vehicles) {
    const data = loadSubset(v);
    for (const gen of v.generations) {
      const genYears = range(gen.start, Math.min(gen.end, thisYear));
      const rowYears = genYears.filter((y) => wanted.has(y));
      if (!rowYears.length) continue;
      const recallsByYear = new Map<number, Recall[]>();
      for (const y of genYears) recallsByYear.set(y, await fetchRecalls(v, y));
      const ev = buildGenerationEvidence(gen.name, genYears, data.complaints, data.bulletins, recallsByYear, o.excerpts);
      const name = `${v.make} ${v.model} ${gen.name} (${gen.start}-${gen.end})`;
      if (!ev.candidates.length && !ev.recalls.length) { console.log(`${name}: not enough evidence, skipped`); continue; }
      jobs.push({ v, gen, ev, rowYears, name });
    }
  }
  return jobs;
}

// ─── Claude ─────────────────────────────────────────────────────────────────

type Usage = { input: number; output: number; cost: number; requests: number };

function addUsage(usage: Usage, o: Options, u: { input_tokens: number; output_tokens: number }) {
  usage.input += u.input_tokens;
  usage.output += u.output_tokens;
  usage.cost += costOf(o.ai, u.input_tokens, u.output_tokens, !o.now);
  usage.requests++;
}

/** Free: asks Claude how big each request is, without sending it, and prices the run. */
async function countTokens(claude: Anthropic, o: Options, jobs: Job[]) {
  const sizes: number[] = [];
  for (const j of jobs) {
    const { model, system, messages, output_config } = wordingRequest(o.ai, j.name, j.ev, o.effort);
    const n = (await claude.messages.countTokens({ model, system, messages, output_config })).input_tokens;
    sizes.push(n);
    console.log(`  ${String(n).padStart(7)} tokens  ${j.name}`);
  }
  const m = MODELS[o.ai];
  const over = m.long ? sizes.filter((n) => n > m.long!.over).length : 0;
  const total = sizes.reduce((a, b) => a + b, 0);
  console.log(`\n${jobs.length} requests, ${total.toLocaleString()} input tokens (average ${Math.round(total / jobs.length).toLocaleString()}, largest ${Math.max(...sizes).toLocaleString()}).`);
  if (over) console.log(`${over} of them are over ${m.long!.over.toLocaleString()} tokens, so they pay ${m.id}'s higher price.`);
  const inputCost = sizes.reduce((a, n) => a + costOf(o.ai, n, 0, true), 0);
  console.log(`Input alone, batch price on ${m.id}: about $${inputCost.toFixed(2)}. Output (the answers and thinking) comes on top; a paid test run measures it.`);
}

async function wordInstant(claude: Anthropic, o: Options, jobs: Job[], usage: Usage) {
  const out = new Map<Job, GenWording>();
  for (const j of jobs) {
    console.log(`asking Claude: ${j.name}`);
    // Streamed: the library refuses a long answer sent any other way outside batch mode.
    const msg = await claude.messages.stream(wordingRequest(o.ai, j.name, j.ev, o.effort)).finalMessage();
    addUsage(usage, o, msg.usage);
    out.set(j, readWording(msg, j.name, j.ev));
  }
  return out;
}

async function wordBatch(claude: Anthropic, o: Options, jobs: Job[], usage: Usage, resumeId?: string) {
  let id = resumeId;
  if (!id) {
    const batch = await claude.messages.batches.create({
      requests: jobs.map((j, i) => ({ custom_id: `job-${i}`, params: wordingRequest(o.ai, j.name, j.ev, o.effort) })),
    });
    id = batch.id;
    fs.mkdirSync(BATCH_DIR, { recursive: true });
    fs.writeFileSync(lastBatchFile(o.ai), JSON.stringify({ id, options: o, jobs: jobs.map((j) => j.name) }, null, 2));
    console.log(`\nSent ${jobs.length} generation(s) to Claude's batch service (${id}).`);
    console.log("This usually takes under an hour. Leave this window open; if it closes, run again with --resume.");
  } else console.log(`\nResuming batch ${id}.`);

  const started = Date.now();
  for (;;) {
    const b = await claude.messages.batches.retrieve(id);
    if (b.processing_status === "ended") break;
    const c = b.request_counts;
    const done = c.succeeded + c.errored + c.canceled + c.expired;
    console.log(`  ${Math.round((Date.now() - started) / 60000)} min: ${done} of ${jobs.length} done`);
    await new Promise((r) => setTimeout(r, POLL_MS));
  }

  const out = new Map<Job, GenWording>();
  for await (const r of await claude.messages.batches.results(id)) {
    const j = jobs[Number(r.custom_id.replace("job-", ""))];
    if (!j) continue;
    if (r.result.type !== "succeeded") { console.log(`  ${j.name}: ${r.result.type}, skipped (run that car again later)`); continue; }
    addUsage(usage, o, r.result.message.usage);
    try { out.set(j, readWording(r.result.message, j.name, j.ev)); }
    catch (e) { console.log(`  ${j.name}: ${e instanceof Error ? e.message : e}, skipped`); }
  }
  return out;
}

// ─── rows ───────────────────────────────────────────────────────────────────

/** Turns one generation's wording into the rows for each model year being saved. */
function rowsFor(j: Job, w: GenWording): Map<number, IssueRow[]> {
  const ev = j.ev;
  const recallOf = new Map(ev.recalls.map((r) => [r.campaign, r]));
  // Which complaints belong to an issue. A component with one issue gives it all its complaints.
  // When a component holds several issues, each extra issue takes the complaints whose text uses
  // its match terms, and the main issue (no terms) takes the rest. Plain counting, no AI.
  const said = (text: string, terms: string[]) => { const t = text.toLowerCase(); return terms.some((x) => t.includes(x)); };
  const complaintsOf = (i: IssueWording) => i.components.flatMap((c) => {
    const list = ev.complaintsByComponent.get(c) ?? ([] as Complaint[]);
    const others = w.issues.filter((o) => o !== i && o.components.includes(c));
    if (!others.length) return list;
    if (i.match_terms.length) return list.filter((x) => said(x.text, i.match_terms));
    const taken = others.flatMap((o) => o.match_terms);
    return list.filter((x) => !said(x.text, taken));
  });
  const keyOf = (i: IssueWording) => i.components.join(" + ") + (i.match_terms.length ? ` : ${i.match_terms[0]}` : "");
  // Safety net for repeats Claude didn't merge: issues with the same title or the same failing
  // part are one issue. Their complaints are pooled (each owner counted once). An issue naming
  // the same part as a recall is treated as that recall's complaints.
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const recallByPart = new Map(w.recalls.map((r) => [norm(r.part_name), r.campaigns[0]]));
  const groups: { members: IssueWording[]; list: Complaint[] }[] = [];
  for (const i of w.issues.filter((x) => x.include)) {
    const list = complaintsOf(i);
    const g = groups.find((x) => x.members.some((m) => norm(m.title) === norm(i.title) || norm(m.part_name) === norm(i.part_name)));
    if (g) { g.members.push(i); g.list.push(...list); } else groups.push({ members: [i], list: [...list] });
  }
  const issues = groups.map(({ members, list }) => {
    const lead = members.reduce((a, b) => (complaintsOf(b).length > complaintsOf(a).length ? b : a));
    const i: IssueWording = members.length === 1 ? lead : {
      ...lead,
      components: [...new Set(members.flatMap((m) => m.components))].sort(),
      related_bulletins: [...new Set(members.flatMap((m) => m.related_bulletins))],
      years: [...new Set(members.flatMap((m) => m.years))].sort(),
      strands_driver: members.some((m) => m.strands_driver),
      causes_crash_or_fire: members.some((m) => m.causes_crash_or_fire),
      matches_recall: members.map((m) => m.matches_recall).find(Boolean) ?? "",
    };
    if (!i.matches_recall) i.matches_recall = recallByPart.get(norm(i.part_name)) ?? "";
    const s = statsOf(list, ev.totalComplaints);
    const crashOrFire = causesFireOrCrash(s, i.components, i.causes_crash_or_fire);
    return { i, list, merged: members.length, s, crashOrFire, urgency: urgencyOf({ s, crashOrFire, strands: i.strands_driver, bulletins: i.related_bulletins.length }) };
  }).filter((x) => x.s.complaintCount >= MIN_COMPLAINTS); // a split-off issue needs enough matching complaints of its own

  const byYear = new Map<number, IssueRow[]>();
  for (const year of j.rowYears) {
    const rows: IssueRow[] = [];
    const recalledHere = new Set<string>();

    for (const rw of w.recalls) {
      const camps = rw.campaigns.filter((c) => recallOf.get(c)!.years.includes(year));
      if (!camps.length) continue;
      camps.forEach((c) => recalledHere.add(c));
      // Owner complaints that describe this recalled defect are folded into the recall entry.
      const matched = issues.filter((x) => rw.campaigns.includes(x.i.matches_recall));
      const s = statsOf(matched.flatMap((x) => x.list), ev.totalComplaints);
      const parkIt = camps.some((c) => recallOf.get(c)!.parkIt);
      rows.push({
        year,
        nhtsa_component: `RECALL ${rw.campaigns[0]}`,
        title: rw.title,
        part_name: rw.part_name,
        symptom: rw.symptom,
        urgency: recallUrgency({ parkIt, ownerReports: s.complaintCount }),
        complaint_count: s.byYear[year] ?? 0,
        has_recall: true,
        recall_campaigns: camps,
        tsb_numbers: [...new Set(matched.flatMap((x) => x.i.related_bulletins))],
        crash_or_fire: matched.some((x) => x.crashOrFire),
        strands_driver: parkIt || matched.some((x) => x.i.strands_driver),
        diy_friendly: false,
        miles_low: s.milesLow,
        miles_high: s.milesHigh,
        miles_reported: s.milesReported,
        towed_count: s.towedCount,
        sort_order: 0,
      });
    }

    for (const x of issues) {
      if (!x.i.years.includes(year)) continue;
      if (x.i.matches_recall && recalledHere.has(x.i.matches_recall)) continue; // shown in the recall entry
      rows.push({
        year,
        nhtsa_component: keyOf(x.i),
        title: x.i.title,
        part_name: x.i.part_name,
        symptom: x.i.symptom,
        urgency: x.urgency,
        complaint_count: x.s.byYear[year] ?? 0,
        has_recall: false,
        recall_campaigns: [],
        tsb_numbers: x.i.related_bulletins,
        crash_or_fire: x.crashOrFire,
        strands_driver: x.i.strands_driver,
        diy_friendly: x.i.diy_friendly,
        miles_low: x.s.milesLow,
        miles_high: x.s.milesHigh,
        miles_reported: x.s.milesReported,
        towed_count: x.s.towedCount,
        sort_order: 0,
      });
    }

    // Complaint issues first (urgency, then this year's complaints), recalls after; the page draws recalls in their own box.
    rows.sort((a, b) => Number(a.has_recall) - Number(b.has_recall) || a.urgency - b.urgency || b.complaint_count - a.complaint_count);
    rows.forEach((r, k) => (r.sort_order = k + 1));
    byYear.set(year, rows);
  }
  return byYear;
}

function printGeneration(j: Job, w: GenWording, rows: Map<number, IssueRow[]>) {
  console.log(`\n=== ${j.name}: ${j.ev.totalComplaints} complaints, ${j.ev.recalls.length} recall campaigns ===`);
  const seen = new Map<string, { r: IssueRow; years: number[]; total: number }>();
  for (const [year, list] of rows) for (const r of list) {
    const e = seen.get(r.nhtsa_component) ?? { r, years: [], total: 0 };
    e.years.push(year);
    e.total += r.complaint_count;
    seen.set(r.nhtsa_component, e);
  }
  const all = [...seen.values()].sort((a, b) => a.r.urgency - b.r.urgency || b.total - a.total);
  const yrs = (ys: number[]) => (ys.length > 1 ? `${ys[0]}-${ys[ys.length - 1]}` : String(ys[0]));
  for (const e of all.filter((x) => !x.r.has_recall)) {
    const extra = [e.r.tsb_numbers.length ? `${e.r.tsb_numbers.length} bulletin(s)` : "", e.r.miles_low ? `${e.r.miles_low.toLocaleString("en-US")}-${e.r.miles_high!.toLocaleString("en-US")} mi` : ""].filter(Boolean).join(" · ");
    console.log(`   ${BADGE[e.r.urgency]}  ${String(e.total).padStart(4)}  ${e.r.title}  [${yrs(e.years)}]${extra ? `  (${extra})` : ""}`);
  }
  const recalls = all.filter((x) => x.r.has_recall);
  if (recalls.length) {
    console.log("   RECALLS BOX:");
    for (const e of recalls) console.log(`   ${e.r.urgency === 1 ? "REPLACE NOW" : "recall     "}  ${String(e.total).padStart(4)}  ${e.r.title}  [${yrs(e.years)}]`);
  }
  const merged = w.issues.filter((i) => i.components.length > 1);
  for (const m of merged) console.log(`   merged: ${m.components.join(" + ")} -> "${m.title}"`);
  for (const s of w.issues.filter((i) => i.match_terms.length)) console.log(`   split: ${s.components.join(" + ")} also -> "${s.title}" (matched on: ${s.match_terms.join(", ")})`);
}

// ─── main ───────────────────────────────────────────────────────────────────

async function main() {
  let o = readOptions();
  let resumeId: string | undefined;
  if (o.resume) {
    const file = lastBatchFile(o.ai);
    if (!fs.existsSync(file)) throw new Error(`No ${o.ai} batch to resume.`);
    const last = JSON.parse(fs.readFileSync(file, "utf8"));
    resumeId = last.id;
    o = { excerpts: SAMPLE_TEXTS, effort: "medium", ...last.options, countOnly: false, resume: true }; // older batches saved fewer options
  }
  if (!o.noAi && !process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is missing from .env.local (or use --no-ai for a test run)");
  const claude = o.noAi ? null : new Anthropic();
  const db = o.dryRun ? null : adminClient();

  if (o.refresh) fs.rmSync(RECALL_CACHE, { recursive: true, force: true }); // fresh recalls too
  await buildSubset(o.refresh);
  const jobs = await buildJobs(o);
  if (!jobs.length) { console.log("Nothing to do."); return; }
  if (claude && o.countOnly) { await countTokens(claude, o, jobs); return; }
  if (claude && !o.resume && !o.yes && jobs.length > MAX_UNCONFIRMED)
    throw new Error(`This would send ${jobs.length} generations to Claude (roughly $${Math.round(jobs.length * ROUGH_COST_PER_GENERATION[o.ai])} on ${o.ai}). Runs over ${MAX_UNCONFIRMED} need --yes. Try --no-ai first to see what it would build for free.`);

  const usage: Usage = { input: 0, output: 0, cost: 0, requests: 0 };
  let wording: Map<Job, GenWording>;
  if (!claude) wording = new Map(jobs.map((j) => [j, placeholderWording(j.ev)]));
  else if (o.now) wording = await wordInstant(claude, o, jobs, usage);
  else wording = await wordBatch(claude, o, jobs, usage, resumeId);

  // Each setting gets its own folder, so test runs can be compared side by side.
  const variant = [o.ai, o.excerpts !== SAMPLE_TEXTS ? `x${o.excerpts}` : "", o.effort !== "medium" ? o.effort : ""].filter(Boolean).join("-");
  const previewDir = path.resolve(".cache/preview", o.noAi ? "draft" : variant);
  fs.mkdirSync(previewDir, { recursive: true });
  const modelIds = new Map<SeedVehicle, string>();
  const jobIds = db ? await saveJobs(db) : new Map<string, string>();
  let saved = 0;

  for (const j of jobs) {
    const w = wording.get(j);
    if (!w) continue;
    const rows = rowsFor(j, w);
    printGeneration(j, w, rows);
    for (const [year, list] of rows) {
      const file = path.join(previewDir, `${j.v.nhtsaMake.toLowerCase()}-${j.v.slug}-${year}.json`);
      fs.writeFileSync(file, JSON.stringify({ vehicle: `${year} ${j.v.make} ${j.v.model}`, generation: j.gen.name, issues: list }, null, 2));
      if (list.filter((r) => !r.has_recall).length < 3) console.log(`   ${year}: under 3 issues, page will be noindex`);
    }
    if (db) {
      if (!modelIds.has(j.v)) modelIds.set(j.v, await upsertVehicle(db, j.v));
      for (const [year, list] of rows) {
        const kept = await saveYear(db, modelIds.get(j.v)!, year, list, jobIds);
        saved += list.length;
        if (kept.length) console.log(`   ${year}: no longer listed but kept (has parts or sources attached): ${kept.join(", ")}`);
      }
    }
  }

  console.log(`\nDone. ${o.dryRun ? `Dry run: nothing saved. Previews in ${path.relative(process.cwd(), previewDir)}` : `${saved} rows saved to Supabase.`}`);
  if (claude) {
    const m = MODELS[o.ai];
    const per = usage.requests ? usage.cost / usage.requests : 0;
    console.log(`Claude (${m.id}${o.now ? "" : ", batch"}, ${o.excerpts} excerpts, ${o.effort} effort): ${usage.input.toLocaleString()} input + ${usage.output.toLocaleString()} output tokens, about $${usage.cost.toFixed(2)} ($${per.toFixed(4)} per generation${o.now ? "; batch would be half" : ""}).`);
  }
}

main().catch((e) => {
  console.error(`\nStopped: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
