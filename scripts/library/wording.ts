// The one AI step: Claude reads the owner complaints, recalls and service bulletins for one
// GENERATION and writes plain-English wording for each issue. It also merges components that
// are really the same failure (NHTSA files a broken sun visor under both STRUCTURE and
// EQUIPMENT) and says which years each failure applies to. It never sets urgency, never
// invents numbers, and never names part numbers. The key lives only in .env.local.

import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { GenEvidence } from "./evidence";

// Which Claude model writes the wording. Prices are US$ per million tokens (standard rate;
// batch mode is half), checked Dec 2026. Haiku has two price cards: a request over 100,000 input
// tokens costs five times as much, so keep Haiku requests under it (--excerpts). Haiku also counts
// the same text as about 30% more tokens than Sonnet does.
type Price = { id: string; in: number; out: number; long?: { over: number; in: number; out: number } };
export const MODELS: Record<"opus" | "sonnet" | "haiku", Price> = {
  opus: { id: "claude-opus-5-5", in: 4, out: 20 },
  sonnet: { id: "claude-sonnet-5-5", in: 2, out: 10 },
  haiku: { id: "claude-haiku-5-5", in: 0.1, out: 0.5, long: { over: 100_000, in: 0.5, out: 2.5 } },
};
export type ModelKey = keyof typeof MODELS;

/** What one request costs in US$. Price card chosen by that request's own input size. */
export function costOf(model: ModelKey, input: number, output: number, batch: boolean): number {
  const m = MODELS[model];
  const p = m.long && input > m.long.over ? m.long : m;
  return ((input * p.in + output * p.out) / 1_000_000) * (batch ? 0.5 : 1);
}

const Wording = z.object({
  issues: z.array(
    z.object({
      components: z.array(z.string()).describe("One or more components exactly as given. Several only when they describe the same failure"),
      match_terms: z.array(z.string()).describe("Only when its component also holds another issue: short phrases owners use for THIS failure, else empty"),
      include: z.boolean().describe("false if the complaints show no consistent failing part"),
      title: z.string().describe("What goes wrong, in owner words, max 60 characters"),
      part_name: z.string().describe("The part that fails, general name, no part numbers"),
      symptom: z.string().describe("One sentence: what the driver hears, feels or sees"),
      strands_driver: z.boolean(),
      causes_crash_or_fire: z.boolean().describe("true only if the excerpts show this failure itself causing crashes or fires"),
      diy_friendly: z.boolean(),
      related_bulletins: z.array(z.string()).describe("IDs of the given bulletins about this same failure"),
      matches_recall: z.string().describe("Campaign number of the recall this failure IS, or empty"),
      years: z.array(z.number()).describe("Model years of this generation the failure applies to"),
    }),
  ),
  recalls: z.array(
    z.object({
      campaigns: z.array(z.string()).describe("Campaign numbers covering the same defect"),
      title: z.string().describe("What the defect does, max 60 characters"),
      part_name: z.string().describe("The recalled part, general name"),
      symptom: z.string().describe("One sentence: what could happen or what the driver may notice"),
    }),
  ),
});
type Raw = z.infer<typeof Wording>;
const FORMAT = zodOutputFormat(Wording);

export type IssueWording = Omit<Raw["issues"][number], "components"> & { components: string[] };
export type RecallWording = Raw["recalls"][number];
export type GenWording = { issues: IssueWording[]; recalls: RecallWording[] };

const SYSTEM = `You write the issue list for Tuunup, a site that tells car owners which parts on their car are known to fail, so they can replace them before they break.

You get NHTSA evidence for one vehicle GENERATION (model years that share a design): recalls, then owner complaints grouped by NHTSA component, each with per-year counts, mileage, towed, crash and fire flags, excerpts tagged with their model year, and manufacturer service bulletins.

Issues (one entry per real failure):
- Use only the evidence given. Never invent mileage, failure rates, costs, part numbers or causes.
- For each component, identify the most common specific failure. Every component must appear in at least one issue.
- A component can hold more than one real failure (ENGINE might hold both an AC condenser leak and oil that smells of fuel). When a second or third failure shows up in several excerpts on its own, list it as a separate issue for the same component and give it match_terms: 3 to 8 short lowercase phrases owners actually write for that failure ("condenser", "oil smells like gas", "oil level rising"), specific enough not to catch the other failures. Leave match_terms empty on the main failure of each component; it gets the complaints the other issues' terms don't match.
- components: usually one. Put several components in one issue only when the MAIN failure in each of them is the same failure of the same part (a sun visor that splits, filed under both STRUCTURE and EQUIPMENT; automatic emergency braking for no reason, filed under both SERVICE BRAKES and FORWARD COLLISION AVOIDANCE). Never merge a component into another issue just because some of its complaints mention that failure, and never merge different failures: every complaint in a merged component is counted toward the issue.
- title: what goes wrong, in the words an owner would use ("Brakes feel soft and the pedal sinks", "AC stops blowing cold"). Not the NHTSA category name. Max 60 characters, sentence case, no period.
- part_name: the specific part that fails, as a mechanic would name it, plain words first ("Front lower control arm bushing", "AC compressor clutch"). Never a part number or brand.
- symptom: one sentence, what the driver hears, feels or sees before or when it fails.
- strands_driver: true only if this failure commonly leaves the car undrivable or unsafe to keep driving (stalls, won't start, overheats, loses brakes or steering, transmission stops moving the car). Towed counts are a strong hint.
- causes_crash_or_fire: true only if several excerpts describe this failure itself causing a crash or a fire. False when the crash happened for another reason and the complaint is about how the part behaved during or after it (airbags not deploying, seat belts not locking, damage found after a collision).
- diy_friendly: true only if a typical owner with basic hand tools could replace the part in a driveway in an afternoon (bulbs, wipers, batteries, filters, sensors, simple bolt-on parts). False for transmissions, internal engine work, airbags, anything needing special tools, lifts or programming.
- related_bulletins: only IDs from the bulletins listed under that issue's components, and only ones about the same failure. Ignore bulletins about tools, software procedures or unrelated problems.
- matches_recall: the campaign number only when the failure owners describe IS the recalled defect (same part, same failure), otherwise empty. A recall on a different part of the same system does not count.
- years: the model years this failure applies to. Default to every year of the generation, because these years share their parts. Leave a year out only when the evidence shows the part or design changed, or the failure is clearly limited to certain years (a year with many complaints next to years with almost none, an engine offered only in some years).
- include: false when the complaints do not point at a consistent failing part (mixed unrelated gripes, driver error, crash damage stories, dealer complaints).

Recalls (shown in their own box on the page):
- Group campaigns that fix the same defect into one entry (repeated airbag inflator recalls become one). Every campaign must appear in exactly one entry.
- title says what the defect does ("Driver airbag inflator can rupture in a crash", "Owner's manual missing child seat information"). Plain and calm, do not inflate minor recalls.

Voice: blunt about the car, never alarmist. No hype, no exclamation marks, no em dashes.`;

function render(vehicle: string, ev: GenEvidence): string {
  const out = [`Vehicle: ${vehicle}, ${ev.generation}, model years ${ev.years[0]}-${ev.years[ev.years.length - 1]}`, `Total complaints in this generation: ${ev.totalComplaints}`];
  if (ev.recalls.length) {
    out.push("", "# Recalls");
    for (const r of ev.recalls) out.push(`- ${r.campaign} (years ${r.years.join(", ")}) [${r.component}]: ${r.summary.slice(0, 400)} Consequence: ${r.consequence.slice(0, 200)}`);
  }
  out.push("", "# Complaints by component");
  ev.candidates.forEach((c, i) => {
    out.push("", `## ${i + 1}. Component: ${c.component}`);
    out.push(`Complaints: ${c.complaintCount} (${Math.round(c.share * 100)}% of this generation's), towed: ${c.towedCount}, crash: ${c.crashCount}, fire: ${c.fireCount}`);
    out.push(`By year: ${ev.years.map((y) => `${y}: ${c.byYear[y] ?? 0}`).join(", ")}`);
    if (c.milesReported >= 5) out.push(`Reported mileage at failure, middle half: ${c.milesLow}-${c.milesHigh} (from ${c.milesReported} reports)`);
    if (c.bulletins.length) {
      out.push("Manufacturer bulletins:");
      for (const b of c.bulletins) out.push(`- ${b.id} (${b.type}, ${b.year}): ${b.summary.slice(0, 300)}`);
    }
    if (c.samples.length) {
      out.push("Owner complaint excerpts:");
      for (const s of c.samples) out.push(`- ${s}`);
    }
  });
  return out.join("\n");
}

export type Effort = "low" | "medium" | "high";

/** The request for one generation. Same shape for instant and batch mode. */
export function wordingRequest(model: ModelKey, vehicle: string, ev: GenEvidence, effort: Effort = "medium"): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: MODELS[model].id,
    // Haiku can think for 60,000+ tokens on a big truck or van (18 of 774 hit 64,000 on 15 Dec 2026).
    // A cut-off answer is wasted money, so allow the model's full 128,000; only what is used is billed.
    max_tokens: 128000,
    output_config: { effort, format: { type: FORMAT.type, schema: FORMAT.schema } },
    system: SYSTEM,
    messages: [{ role: "user", content: render(vehicle, ev) }],
  };
}

/** Reads Claude's answer and keeps only what matches the evidence that was sent. */
export function readWording(msg: Anthropic.Message, vehicle: string, ev: GenEvidence): GenWording {
  if (msg.stop_reason === "refusal") throw new Error(`Claude declined the request for ${vehicle}`);
  if (msg.stop_reason === "max_tokens") throw new Error(`Claude's answer was cut off for ${vehicle}`);
  const text = msg.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error(`Claude returned no wording for ${vehicle}`);
  const parsed = FORMAT.parse(text.text);

  const known = new Map(ev.candidates.map((c) => [c.component, c]));
  const campaigns = new Set(ev.recalls.map((r) => r.campaign));
  const yearsOk = new Set(ev.years);
  const used = new Set<string>();
  const mainOf = new Set<string>(); // components that already have their main (term-less) issue

  const issues: IssueWording[] = [];
  for (const w of parsed.issues) {
    const comps = [...new Set(w.components.map((c) => c.trim().toUpperCase()))].filter((c) => known.has(c));
    if (!comps.length) continue;
    const terms = [...new Set(w.match_terms.map((t) => t.trim().toLowerCase()))].filter((t) => t.length >= 3);
    if (!terms.length) {
      // Only one main issue per component, otherwise its complaints would be counted twice.
      if (comps.some((c) => mainOf.has(c))) { console.log(`   note: dropped "${w.title}" for ${vehicle} (second main issue for ${comps.join(", ")})`); continue; }
      comps.forEach((c) => mainOf.add(c));
    }
    comps.forEach((c) => used.add(c));
    const tsbs = new Set(comps.flatMap((c) => known.get(c)!.bulletins.map((b) => b.id)));
    let years = [...new Set(w.years)].filter((y) => yearsOk.has(y)).sort();
    if (!years.length) years = ev.years.filter((y) => comps.some((c) => (known.get(c)!.byYear[y] ?? 0) > 0));
    issues.push({
      ...w,
      components: comps.sort(),
      match_terms: terms,
      title: w.title.replace(/\.$/, "").slice(0, 80),
      related_bulletins: [...new Set(w.related_bulletins)].filter((id) => tsbs.has(id)),
      matches_recall: campaigns.has(w.matches_recall.trim()) ? w.matches_recall.trim() : "",
      years,
    });
  }
  const missed = [...known.keys()].filter((c) => !used.has(c));
  if (missed.length) console.log(`   note: Claude left out ${missed.join(", ")} for ${vehicle} (not listed)`);

  const recalls: RecallWording[] = [];
  const covered = new Set<string>();
  for (const r of parsed.recalls) {
    const ids = [...new Set(r.campaigns.map((c) => c.trim()))].filter((c) => campaigns.has(c) && !covered.has(c));
    if (!ids.length) continue;
    ids.forEach((c) => covered.add(c));
    recalls.push({ ...r, campaigns: ids.sort(), title: r.title.replace(/\.$/, "").slice(0, 80) });
  }
  const uncovered = [...campaigns].filter((c) => !covered.has(c));
  if (uncovered.length) throw new Error(`Claude skipped recall(s) ${uncovered.join(", ")} for ${vehicle}`);

  return { issues, recalls };
}

/** Placeholder wording for test runs without a Claude key. Never written to the database. */
export function placeholderWording(ev: GenEvidence): GenWording {
  return {
    issues: ev.candidates.map((c) => ({
      components: [c.component],
      match_terms: [],
      include: true,
      title: `[draft] ${c.component.toLowerCase()}`,
      part_name: "[needs Claude pass]",
      symptom: "[needs Claude pass]",
      strands_driver: c.towedCount / c.complaintCount >= 0.2,
      causes_crash_or_fire: false,
      diy_friendly: false,
      related_bulletins: [],
      matches_recall: "",
      years: ev.years,
    })),
    recalls: ev.recalls.map((r) => ({ campaigns: [r.campaign], title: `[draft] recall ${r.campaign}`, part_name: "[needs Claude pass]", symptom: "[needs Claude pass]" })),
  };
}
