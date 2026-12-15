// Turns raw NHTSA rows for one GENERATION (years that share a design) into ranked candidate
// issues with their evidence. Pooling the years gives Claude more owner reports to read and
// means one Claude call per generation instead of one per year (Sam, 2 Dec 2026).
// Everything here is counting. No AI, no guessing.

import { groupOf, IGNORED, type Bulletin, type Complaint, type Recall } from "./nhtsa";
import { MIN_COMPLAINTS } from "./urgency";

export const TOP_N = 18;
export { MIN_COMPLAINTS } from "./urgency"; // lives with the other rules so /how-it-works can show it
export const SAMPLE_TEXTS = 18; // owner descriptions sent to Claude per component (--excerpts changes it)
const TEXT_CHARS = 420;
const MAX_BULLETINS = 12;

export type YearCount = { count: number; odis: string[] };

export type Candidate = {
  component: string; // the grouped NHTSA component
  odis: string[]; // every complaint id, so merged components can be counted without double counting
  complaintCount: number; // whole generation
  share: number; // share of the generation's complaints
  byYear: Record<number, number>; // complaints per model year
  crashCount: number;
  fireCount: number;
  crashFireCount: number;
  towedCount: number;
  milesLow: number | null;
  milesHigh: number | null;
  milesReported: number;
  bulletins: Bulletin[];
  samples: string[];
};

export type GenRecall = Recall & { years: number[]; groups: string[] };

export type GenEvidence = {
  generation: string;
  years: number[]; // every year in the generation (evidence), not only the ones being saved
  totalComplaints: number;
  candidates: Candidate[];
  recalls: GenRecall[];
};

function percentile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo));
}

// Evenly spaced picks so the sample spans early and late reports and every year, not just the first few.
function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  const step = items.length / n;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * step)]);
}

/** Pooled stats for a set of complaints (one component, or several merged ones). */
export function statsOf(list: Complaint[], total: number) {
  const byOdi = new Map<string, Complaint>();
  for (const c of list) if (!byOdi.has(c.odi)) byOdi.set(c.odi, c); // one owner, one count
  const uniq = [...byOdi.values()];
  const miles = uniq.map((c) => c.miles).filter((m) => m > 0 && m < 400_000).sort((a, b) => a - b);
  const byYear: Record<number, number> = {};
  for (const c of uniq) byYear[c.year] = (byYear[c.year] ?? 0) + 1;
  return {
    odis: uniq.map((c) => c.odi),
    complaintCount: uniq.length,
    share: total ? uniq.length / total : 0,
    byYear,
    crashCount: uniq.filter((c) => c.crash).length,
    fireCount: uniq.filter((c) => c.fire).length,
    crashFireCount: uniq.filter((c) => c.crash || c.fire).length,
    towedCount: uniq.filter((c) => c.towed).length,
    milesLow: miles.length >= 5 ? percentile(miles, 0.25) : null,
    milesHigh: miles.length >= 5 ? percentile(miles, 0.75) : null,
    milesReported: miles.length,
    uniq,
  };
}

export function buildGenerationEvidence(
  generation: string,
  years: number[],
  complaints: Complaint[],
  bulletins: Bulletin[],
  recallsByYear: Map<number, Recall[]>,
  sampleTexts = SAMPLE_TEXTS,
): GenEvidence & { complaintsByComponent: Map<string, Complaint[]> } {
  const inGen = new Set(years);
  const groups = new Map<string, Complaint[]>();
  const allOdi = new Set<string>();
  for (const c of complaints) {
    if (!inGen.has(c.year)) continue;
    const g = groupOf(c.component);
    if (IGNORED.has(g)) continue;
    allOdi.add(c.odi);
    const list = groups.get(g) ?? [];
    list.push(c);
    groups.set(g, list);
  }
  const total = allOdi.size;

  // Recalls: one entry per campaign, with the model years it covers.
  const recalls = new Map<string, GenRecall>();
  for (const y of years) {
    for (const r of recallsByYear.get(y) ?? []) {
      const have = recalls.get(r.campaign);
      if (have) { if (!have.years.includes(y)) have.years.push(y); continue; }
      const parts = r.component.split(/;\s*/).map(groupOf).filter((g) => !IGNORED.has(g));
      recalls.set(r.campaign, { ...r, years: [y], groups: [...new Set(parts)] });
    }
  }

  const bulletinsBy = new Map<string, Bulletin[]>();
  const seenTsb = new Set<string>();
  for (const b of bulletins.filter((x) => inGen.has(x.year))) {
    if (seenTsb.has(b.id)) continue; // the same bulletin is listed once per model year
    seenTsb.add(b.id);
    for (const c of b.components) {
      const g = groupOf(c);
      const list = bulletinsBy.get(g) ?? [];
      if (!list.includes(b)) list.push(b);
      bulletinsBy.set(g, list);
    }
  }

  const candidates: Candidate[] = [];
  for (const [g, list] of groups) {
    const s = statsOf(list, total);
    if (s.complaintCount < MIN_COMPLAINTS) continue;
    const withText = s.uniq.filter((c) => c.text.length > 40).sort((a, b) => a.year - b.year);
    candidates.push({
      component: g,
      odis: s.odis,
      complaintCount: s.complaintCount,
      share: s.share,
      byYear: s.byYear,
      crashCount: s.crashCount,
      fireCount: s.fireCount,
      crashFireCount: s.crashFireCount,
      towedCount: s.towedCount,
      milesLow: s.milesLow,
      milesHigh: s.milesHigh,
      milesReported: s.milesReported,
      bulletins: (bulletinsBy.get(g) ?? []).sort((a, b) => rankBulletin(a) - rankBulletin(b)).slice(0, MAX_BULLETINS),
      samples: spread(withText, sampleTexts).map((c) => {
        const head = [String(c.year), c.miles ? `${c.miles.toLocaleString("en-US")} mi` : "", c.towed ? "towed" : "", c.crash ? "crash" : "", c.fire ? "fire" : ""].filter(Boolean).join(", ");
        return `[${head}] ${c.text.slice(0, TEXT_CHARS)}`;
      }),
    });
  }
  candidates.sort((a, b) => b.complaintCount - a.complaintCount);

  return {
    generation,
    years,
    totalComplaints: total,
    candidates: candidates.slice(0, TOP_N),
    recalls: [...recalls.values()].sort((a, b) => a.campaign.localeCompare(b.campaign)),
    complaintsByComponent: groups,
  };
}

// Warranty extensions and repair bulletins say most about a weak part; tool notices least.
function rankBulletin(b: Bulletin) {
  const t = b.type.toLowerCase();
  if (t.includes("warranty")) return 0;
  if (t.includes("service bulletin") || t.includes("repair")) return 1;
  if (t.includes("campaign")) return 2;
  return 3;
}
