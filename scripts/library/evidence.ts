// Turns raw NHTSA rows for one model year into ranked candidate issues with their evidence.
// Everything here is counting. No AI, no guessing.

import { groupOf, IGNORED, type Bulletin, type Complaint, type Recall } from "./nhtsa";

export const TOP_N = 15;
export const MIN_COMPLAINTS = 3; // fewer than this is noise unless a recall or bulletin backs it
const SAMPLE_TEXTS = 14; // owner descriptions sent to Claude per issue
const TEXT_CHARS = 420;
const MAX_BULLETINS = 12;

export type Candidate = {
  component: string; // the grouped NHTSA component, the re-run key
  complaintCount: number;
  share: number; // share of this year's complaints
  crashFireCount: number;
  crashCount: number;
  fireCount: number;
  injuries: number;
  deaths: number;
  towedCount: number;
  milesLow: number | null;
  milesHigh: number | null;
  milesReported: number;
  recalls: Recall[];
  bulletins: Bulletin[];
  samples: string[];
};

export type YearEvidence = { year: number; totalComplaints: number; candidates: Candidate[] };

function percentile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo));
}

// Evenly spaced picks so the sample spans early and late reports, not just the first few.
function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  const step = items.length / n;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * step)]);
}

export function buildYearEvidence(year: number, complaints: Complaint[], bulletins: Bulletin[], recalls: Recall[]): YearEvidence {
  const rows = complaints.filter((c) => c.year === year);
  const groups = new Map<string, Complaint[]>();
  const allOdi = new Set<string>();
  for (const c of rows) {
    const g = groupOf(c.component);
    if (IGNORED.has(g)) continue;
    allOdi.add(c.odi);
    const list = groups.get(g) ?? [];
    list.push(c);
    groups.set(g, list);
  }
  const total = allOdi.size;

  const recallsBy = new Map<string, Recall[]>();
  for (const r of recalls) {
    for (const part of r.component.split(/;\s*/)) {
      const g = groupOf(part);
      if (IGNORED.has(g)) continue;
      const list = recallsBy.get(g) ?? [];
      if (!list.includes(r)) list.push(r);
      recallsBy.set(g, list);
    }
  }

  const bulletinsBy = new Map<string, Bulletin[]>();
  for (const b of bulletins.filter((x) => x.year === year)) {
    for (const c of b.components) {
      const g = groupOf(c);
      const list = bulletinsBy.get(g) ?? [];
      if (!list.includes(b)) list.push(b);
      bulletinsBy.set(g, list);
    }
  }

  const names = new Set([...groups.keys(), ...recallsBy.keys()]);
  const candidates: Candidate[] = [];
  for (const g of names) {
    const list = groups.get(g) ?? [];
    // One complaint can be filed under several sub-components; count each owner once.
    const byOdi = new Map<string, Complaint>();
    for (const c of list) if (!byOdi.has(c.odi)) byOdi.set(c.odi, c);
    const uniq = [...byOdi.values()];
    const miles = uniq.map((c) => c.miles).filter((m) => m > 0 && m < 400_000).sort((a, b) => a - b);
    const withText = uniq.filter((c) => c.text.length > 40);
    candidates.push({
      component: g,
      complaintCount: uniq.length,
      share: total ? uniq.length / total : 0,
      crashFireCount: uniq.filter((c) => c.crash || c.fire).length,
      crashCount: uniq.filter((c) => c.crash).length,
      fireCount: uniq.filter((c) => c.fire).length,
      injuries: uniq.reduce((s, c) => s + c.injured, 0),
      deaths: uniq.reduce((s, c) => s + c.deaths, 0),
      towedCount: uniq.filter((c) => c.towed).length,
      milesLow: miles.length >= 5 ? percentile(miles, 0.25) : null,
      milesHigh: miles.length >= 5 ? percentile(miles, 0.75) : null,
      milesReported: miles.length,
      recalls: recallsBy.get(g) ?? [],
      bulletins: (bulletinsBy.get(g) ?? [])
        .sort((a, b) => rankBulletin(a) - rankBulletin(b))
        .slice(0, MAX_BULLETINS),
      samples: spread(withText, SAMPLE_TEXTS).map((c) => {
        const head = [c.miles ? `${c.miles.toLocaleString("en-US")} mi` : "", c.towed ? "towed" : "", c.crash ? "crash" : "", c.fire ? "fire" : ""].filter(Boolean).join(", ");
        return (head ? `[${head}] ` : "") + c.text.slice(0, TEXT_CHARS);
      }),
    });
  }

  const kept = candidates
    .filter((c) => c.recalls.length > 0 || c.complaintCount >= MIN_COMPLAINTS)
    .sort((a, b) => b.complaintCount - a.complaintCount);
  // Top N by complaints, plus every component with a recall even if it is outside the top N.
  const top = kept.slice(0, TOP_N);
  for (const c of kept.slice(TOP_N)) if (c.recalls.length) top.push(c);
  return { year, totalComplaints: total, candidates: top };
}

// Warranty extensions and repair bulletins say most about a weak part; tool notices least.
function rankBulletin(b: Bulletin) {
  const t = b.type.toLowerCase();
  if (t.includes("warranty")) return 0;
  if (t.includes("service bulletin") || t.includes("repair")) return 1;
  if (t.includes("campaign")) return 2;
  return 3;
}
