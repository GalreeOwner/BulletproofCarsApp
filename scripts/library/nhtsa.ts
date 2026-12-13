// Free, public-domain NHTSA data:
//   - owner complaints (bulk files, which include mileage at failure and whether the car was towed)
//   - manufacturer service bulletins (bulk files)
//   - recalls (per-vehicle API)
// Bulk files are downloaded once into .cache/nhtsa (gitignored) and trimmed to the seed cars.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import yauzl from "yauzl";
import { SEED, nhtsaMakeOf, nhtsaNames, type SeedVehicle } from "./vehicles";

const CACHE = path.resolve(".cache/nhtsa");
const SUBSET = path.join(CACHE, "subset");
// Recall answers are saved per model and year, so a rerun after an outage picks up where it stopped.
// Deleted by --refresh-data (see build-library), like the bulk files.
export const RECALL_CACHE = path.join(CACHE, "recalls");
const BASE = "https://static.nhtsa.gov/odi/ffdd";
const FIRST_CHUNK = 2005; // complaints for 2008+ cars start arriving in 2007

export type Complaint = {
  odi: string;
  year: number;
  model: string;
  component: string; // raw NHTSA component, e.g. "SERVICE BRAKES, HYDRAULIC:ANTILOCK"
  crash: boolean;
  fire: boolean;
  injured: number;
  deaths: number;
  miles: number; // 0 = not reported
  towed: boolean;
  drive: string; // FWD / AWD / 4WD / RWD, when given
  trans: string; // AUTO / MAN, when given
  text: string; // the owner's description (kept locally only, never published)
};

export type Bulletin = {
  id: string;
  date: string;
  type: string; // "Service Bulletin/Repair Instructions", "Warranty Program / Extension"...
  year: number;
  components: string[];
  summary: string;
};

export type Recall = {
  campaign: string;
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  date: string;
  parkIt: boolean;
};

type Subset = { complaints: Complaint[]; bulletins: Bulletin[] };

// ─── bulk files ─────────────────────────────────────────────────────────────

function chunkRanges(): Array<[number, number]> {
  const now = new Date().getFullYear();
  const out: Array<[number, number]> = [];
  for (let s = FIRST_CHUNK; s <= now; s += 5) out.push([s, Math.min(s + 4, now)]);
  return out;
}

async function download(kind: "cmpl" | "tsbs", prefix: string, refresh: boolean): Promise<string[]> {
  fs.mkdirSync(CACHE, { recursive: true });
  const files: string[] = [];
  for (const [s, e] of chunkRanges()) {
    // NHTSA names the current chunk by the years so far (2025-2026), finished ones by 5 years.
    const candidates = [...new Set([`${prefix}_${s}-${e}.zip`, `${prefix}_${s}-${s + 4}.zip`])];
    let got = false;
    for (const name of candidates) {
      const dest = path.join(CACHE, name);
      if (fs.existsSync(dest) && !refresh) { files.push(dest); got = true; break; }
      const res = await fetch(`${BASE}/${kind}/${name}`);
      if (!res.ok) continue;
      console.log(`  downloading ${name}...`);
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      files.push(dest);
      got = true;
      break;
    }
    if (!got) throw new Error(`NHTSA ${kind} file for ${s}-${e} not found. Check ${BASE}/${kind}/`);
  }
  return files;
}

// Streams every line of the first file inside a zip.
function zipLines(zipPath: string, onLine: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(err);
      zip.readEntry();
      zip.on("entry", (entry) => {
        zip.openReadStream(entry, (e2, stream) => {
          if (e2 || !stream) return reject(e2);
          stream.setEncoding("latin1");
          const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
          rl.on("line", onLine);
          rl.on("close", () => { zip.close(); resolve(); });
        });
      });
      zip.on("error", reject);
    });
  });
}

const subsetFile = (v: SeedVehicle) => path.join(SUBSET, `${v.nhtsaMake.toLowerCase()}-${v.slug}.json`);

function matcher() {
  const map = new Map<string, SeedVehicle>();
  for (const v of SEED) for (const n of nhtsaNames(v)) map.set(`${n.make}|${n.model}`, v);
  return (make: string, model: string) => map.get(`${nhtsaMakeOf(make.trim())}|${model.trim().toUpperCase()}`);
}

const yes = (s: string | undefined) => (s ?? "").trim().toUpperCase() === "Y";
const num = (s: string | undefined) => { const n = parseInt((s ?? "").trim(), 10); return Number.isFinite(n) ? n : 0; };
const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").replace(/\s*\*(PE|RM|TR|JB|CK|NM|BF|AK|DL|SC|KM|MR|JS)\b.*$/i, "").trim();

/** Builds the per-car cache from the bulk files. Slow (a few minutes), so it runs only when needed.
 *  Memory stays flat however many cars the catalogue holds: complaints are written to a scratch
 *  file per car in small batches while the zips stream past, then turned into that car's JSON one
 *  car at a time. (Holding all 419 cars at once ran Node out of memory, 13 Dec 2026.)
 *  An index records which NHTSA names each car's file was built from, so changing a car's names
 *  in catalog.ts rebuilds it instead of leaving stale data. */
const SUBSET_INDEX = () => path.join(SUBSET, "index.json");
const namesKey = (v: SeedVehicle) => nhtsaNames(v).map((n) => `${n.make}|${n.model}`).sort().join(",");

export async function buildSubset(refresh = false) {
  const index: Record<string, string> = fs.existsSync(SUBSET_INDEX()) ? JSON.parse(fs.readFileSync(SUBSET_INDEX(), "utf8")) : {};
  const stale = SEED.filter((v) => refresh || !fs.existsSync(subsetFile(v)) || index[subsetFile(v)] !== namesKey(v));
  if (!stale.length) return;
  console.log(`Preparing NHTSA bulk data for ${stale.length} car(s) (a few minutes)...`);
  const cmplZips = await download("cmpl", "COMPLAINTS_RECEIVED", refresh);
  const tsbZips = await download("tsbs", "TSBS_RECEIVED", refresh);
  const wanted = new Set(stale);
  const all = matcher();
  const match = (make: string, model: string) => { const v = all(make, model); return v && wanted.has(v) ? v : undefined; };

  const scratch = path.join(SUBSET, "_scratch");
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.mkdirSync(scratch, { recursive: true });
  const scratchFile = (v: SeedVehicle) => path.join(scratch, path.basename(subsetFile(v)) + ".ndjson");
  const pending = new Map<SeedVehicle, string[]>();
  const flush = (v: SeedVehicle) => { const p = pending.get(v); if (p?.length) { fs.appendFileSync(scratchFile(v), p.join("\n") + "\n"); p.length = 0; } };

  for (const z of cmplZips) {
    console.log(`  reading ${path.basename(z)}`);
    await zipLines(z, (line) => {
      const f = line.split("\t");
      const v = match(f[3] ?? "", f[4] ?? "");
      if (!v) return;
      const year = num(f[5]);
      if (year < 1990 || year > 2100) return;
      const c: Complaint = {
        odi: (f[1] ?? "").trim(),
        year,
        model: (f[4] ?? "").trim(),
        component: (f[11] ?? "").trim().toUpperCase(),
        crash: yes(f[6]),
        fire: yes(f[8]),
        injured: num(f[9]),
        deaths: num(f[10]),
        miles: num(f[17]),
        towed: yes(f[48]),
        drive: (f[27] ?? "").trim(),
        trans: (f[30] ?? "").trim(),
        text: clean(f[19]),
      };
      const p = pending.get(v) ?? [];
      pending.set(v, p);
      p.push(JSON.stringify(c));
      if (p.length >= 500) flush(v);
    });
  }
  for (const v of pending.keys()) flush(v);
  pending.clear();

  // Bulletins are small (a few thousand rows), so they stay in memory.
  const bulletins = new Map<SeedVehicle, Bulletin[]>();
  for (const z of tsbZips) {
    console.log(`  reading ${path.basename(z)}`);
    const seen = new Map<SeedVehicle, Map<string, Bulletin>>();
    await zipLines(z, (line) => {
      const f = line.split("\t");
      const v = match(f[7] ?? "", f[8] ?? "");
      if (!v) return;
      const year = num(f[9]);
      const id = (f[3] ?? "").trim();
      if (!id || year < 1990 || year > 2100) return;
      const key = `${id}|${year}`;
      const m = seen.get(v) ?? new Map<string, Bulletin>();
      seen.set(v, m);
      const comps = (f[10] ?? "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
      const b = m.get(key);
      if (b) { for (const c of comps) if (!b.components.includes(c)) b.components.push(c); return; }
      m.set(key, { id, date: (f[4] ?? "").trim(), type: (f[6] ?? "").trim(), year, components: comps, summary: clean(f[13]) });
    });
    for (const [v, m] of seen) bulletins.set(v, [...(bulletins.get(v) ?? []), ...m.values()]);
  }

  // One car at a time: scratch file -> that car's JSON.
  for (const v of stale) {
    const file = scratchFile(v);
    const complaints = fs.existsSync(file)
      ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Complaint)
      : [];
    const data: Subset = { complaints, bulletins: bulletins.get(v) ?? [] };
    fs.writeFileSync(subsetFile(v), JSON.stringify(data));
    index[subsetFile(v)] = namesKey(v);
  }
  fs.writeFileSync(SUBSET_INDEX(), JSON.stringify(index));
  fs.rmSync(scratch, { recursive: true, force: true });
  console.log("NHTSA bulk data ready.");
}

export function loadSubset(v: SeedVehicle): Subset {
  return JSON.parse(fs.readFileSync(subsetFile(v), "utf8")) as Subset;
}

// ─── recalls (API) ──────────────────────────────────────────────────────────

type RecallApiRow = {
  NHTSACampaignNumber: string; Component: string; Summary: string; Consequence: string;
  Remedy: string; ReportReceivedDate: string; parkIt?: boolean;
};

export async function fetchRecalls(v: SeedVehicle, year: number): Promise<Recall[]> {
  const out = new Map<string, Recall>();
  for (const { make, model } of nhtsaNames(v)) {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${year}`;
    const cached = path.join(RECALL_CACHE, `${make}-${model}-${year}.json`.toLowerCase().replace(/[^a-z0-9.-]+/g, "_"));
    let body: { results?: RecallApiRow[] } | null = fs.existsSync(cached) ? JSON.parse(fs.readFileSync(cached, "utf8")) : null;
    // NHTSA's API has short outages (503): wait 5s, 15s, 30s, 60s before giving up.
    for (let attempt = 0; attempt < 5 && !body; attempt++) {
      try {
        const res = await fetch(url);
        if (res.ok) body = (await res.json()) as { results?: RecallApiRow[] };
        else if (res.status === 400 || res.status === 404) body = { results: [] };
      } catch { /* retry */ }
      if (!body && attempt < 4) await new Promise((r) => setTimeout(r, [5, 15, 30, 60][attempt] * 1000));
    }
    if (!body) throw new Error(`NHTSA recalls API failed for ${model} ${year} (it may be down; run again later, finished lookups are saved)`);
    if (!fs.existsSync(cached)) {
      fs.mkdirSync(RECALL_CACHE, { recursive: true });
      fs.writeFileSync(cached, JSON.stringify(body));
      await new Promise((r) => setTimeout(r, 300)); // be gentle with a free public service
    }
    for (const r of body.results ?? []) {
      out.set(r.NHTSACampaignNumber, {
        campaign: r.NHTSACampaignNumber,
        component: (r.Component ?? "").toUpperCase(),
        summary: clean(r.Summary),
        consequence: clean(r.Consequence),
        remedy: clean(r.Remedy),
        date: r.ReportReceivedDate,
        parkIt: !!r.parkIt,
      });
    }
  }
  return [...out.values()];
}

// ─── component grouping ─────────────────────────────────────────────────────

// Groups NHTSA's component names into one issue per system. NHTSA files the same
// failure under a few spellings ("ENGINE" vs "ENGINE AND ENGINE COOLING").
const MERGE: Record<string, string> = {
  "SERVICE BRAKES, HYDRAULIC": "SERVICE BRAKES",
  "SERVICE BRAKES, AIR": "SERVICE BRAKES",
  "SERVICE BRAKES, ELECTRIC": "SERVICE BRAKES",
  "ENGINE": "ENGINE AND ENGINE COOLING",
  "ENGINE COOLING": "ENGINE AND ENGINE COOLING",
  "FUEL SYSTEM, GASOLINE": "FUEL SYSTEM",
  "FUEL SYSTEM, DIESEL": "FUEL SYSTEM",
  "FUEL SYSTEM, OTHER": "FUEL SYSTEM",
  "STRUCTURE": "STRUCTURE",
  "VISIBILITY/WIPER": "VISIBILITY", // the same category under its older name
  "FUEL/PROPULSION SYSTEM": "FUEL SYSTEM", // newer name; both runs merged them every time
};

export const IGNORED = new Set(["UNKNOWN OR OTHER", "", "EQUIPMENT ADAPTIVE/MOBILITY", "CHILD SEAT", "TIRES"]);

/** "SERVICE BRAKES, HYDRAULIC:ANTILOCK" → "SERVICE BRAKES". Also handles a comma list from recalls. */
export function groupOf(component: string): string {
  const top = component.split(":")[0].trim().toUpperCase();
  return MERGE[top] ?? top;
}
