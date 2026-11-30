// The fixed urgency formula. Counting only; Claude never sets urgency.
//   1 REPLACE NOW  : a recall was issued for it, or owners report it causing fires or crashes
//   2 PLAN FOR IT  : it strands the driver, it is a large share of complaints,
//                    or the carmaker issued a service bulletin about it (approved by Sam, 29 Nov 2026)
//   3 WATCH IT     : everything else
// Within each level, issues sort by complaint count.
//
// Why the crash rule has thresholds: NHTSA's crash box is ticked whenever a crash happened,
// even when the part didn't cause it. Airbag and seat belt complaints are filed AFTER crashes,
// so for those the crash is the context, not the cause, and it doesn't count.

import type { Candidate } from "./evidence";

export const RULES = {
  fireMin: 2, // two or more fire reports
  crashMin: 5, // at least five crash reports...
  crashShare: 0.1, // ...making up at least 10% of that issue's complaints
  highShare: 0.15, // the issue is 15% or more of the year's complaints
};

const CRASH_IS_CONTEXT = new Set(["AIR BAGS", "SEAT BELTS"]);

// Both must hold: the counts show a pattern, AND Claude found owners describing the failure
// itself causing the crash or fire (not a crash that happened for another reason).
export function causesFireOrCrash(c: Candidate, ownersDescribeIt: boolean): boolean {
  if (!ownersDescribeIt) return false;
  if (c.fireCount >= RULES.fireMin) return true;
  if (CRASH_IS_CONTEXT.has(c.component)) return false;
  return c.crashCount >= RULES.crashMin && c.crashCount / Math.max(1, c.complaintCount) >= RULES.crashShare;
}

export function urgencyOf(o: { isRecall: boolean; c: Candidate; crashOrFire: boolean; strands: boolean; bulletins: number }): 1 | 2 | 3 {
  if (o.isRecall || o.crashOrFire) return 1;
  if (o.strands || o.c.share >= RULES.highShare || o.bulletins > 0) return 2;
  return 3;
}
