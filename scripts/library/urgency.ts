// The fixed urgency formula. Counting only; Claude never sets urgency.
// Worked out once per generation, so every year of a generation shows the same badge.
//
// Issues (from owner complaints):
//   1 REPLACE NOW  : owners report it causing fires or crashes
//   2 PLAN FOR IT  : it strands the driver, it is a large share of complaints,
//                    or the carmaker issued a service bulletin about it (approved by Sam, 29 Nov 2026)
//   3 WATCH IT     : everything else
// Recalls (Sam, 2 Dec 2026): every recall sits in its own Recalls box ("free fix at the dealer,
// check if yours is done"). A recall is ALSO flagged REPLACE NOW (urgency 1) only when NHTSA
// says to park the car, or owners actually report the recalled failure. Otherwise urgency 3.
// Within each level, issues sort by complaint count.
//
// Why the crash rule has thresholds: NHTSA's crash box is ticked whenever a crash happened,
// even when the part didn't cause it. Airbag and seat belt complaints are filed AFTER crashes,
// so for those the crash is the context, not the cause, and it doesn't count.

export const RULES = {
  fireMin: 2, // two or more fire reports
  crashMin: 5, // at least five crash reports...
  crashShare: 0.1, // ...making up at least 10% of that issue's complaints
  highShare: 0.15, // the issue is 15% or more of the generation's complaints
  recallReports: 5, // owner complaints describing the recalled failure that make a recall urgent
};

// A problem needs this many complaints across the whole generation; fewer is noise unless a recall backs it.
export const MIN_COMPLAINTS = 5;

const CRASH_IS_CONTEXT = new Set(["AIR BAGS", "SEAT BELTS"]);

type Stats = { complaintCount: number; crashCount: number; fireCount: number; share: number };

// Both must hold: the counts show a pattern, AND Claude found owners describing the failure
// itself causing the crash or fire (not a crash that happened for another reason).
export function causesFireOrCrash(s: Stats, components: string[], ownersDescribeIt: boolean): boolean {
  if (!ownersDescribeIt) return false;
  if (s.fireCount >= RULES.fireMin) return true;
  if (components.every((c) => CRASH_IS_CONTEXT.has(c))) return false;
  return s.crashCount >= RULES.crashMin && s.crashCount / Math.max(1, s.complaintCount) >= RULES.crashShare;
}

export function urgencyOf(o: { s: Stats; crashOrFire: boolean; strands: boolean; bulletins: number }): 1 | 2 | 3 {
  if (o.crashOrFire) return 1;
  if (o.strands || o.s.share >= RULES.highShare || o.bulletins > 0) return 2;
  return 3;
}

export function recallUrgency(o: { parkIt: boolean; ownerReports: number }): 1 | 3 {
  return o.parkIt || o.ownerReports >= RULES.recallReports ? 1 : 3;
}
