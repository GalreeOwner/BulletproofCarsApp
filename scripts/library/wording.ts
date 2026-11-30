// The one AI step: Claude reads the owner complaints, recalls and service bulletins for one
// model year and writes plain-English wording for each issue. It never sets urgency, never
// invents numbers, and never names part numbers. The key lives only in .env.local.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { YearEvidence } from "./evidence";

export const MODEL = "claude-opus-5-5";

const Wording = z.object({
  issues: z.array(
    z.object({
      component: z.string().describe("Echo the component exactly as given"),
      include: z.boolean().describe("false if the complaints show no consistent failing part"),
      title: z.string().describe("What goes wrong, in owner words, max 60 characters"),
      part_name: z.string().describe("The part that fails, general name, no part numbers"),
      symptom: z.string().describe("One sentence: what the driver hears, feels or sees"),
      strands_driver: z.boolean(),
      causes_crash_or_fire: z.boolean().describe("true only if the excerpts show this failure itself causing crashes or fires"),
      diy_friendly: z.boolean(),
      related_bulletins: z.array(z.string()).describe("IDs of the given bulletins about this same failure"),
      complaints_match_recall: z.boolean().describe("true if most complaints describe the recalled defect itself"),
      recall_title: z.string().describe("Only when recalls are listed, else empty"),
      recall_part_name: z.string().describe("Only when recalls are listed, else empty"),
      recall_symptom: z.string().describe("Only when recalls are listed, else empty"),
    }),
  ),
});

export type IssueWording = z.infer<typeof Wording>["issues"][number];

const SYSTEM = `You write the issue list for Tuunup, a site that tells car owners which parts on their car are known to fail, so they can replace them before they break.

You get NHTSA evidence for one vehicle and model year, grouped by NHTSA component: owner complaint excerpts (with mileage, towed, crash or fire flags where given), recalls, and manufacturer service bulletins. For each component, read the evidence and identify the single most common specific failure.

Rules:
- Use only the evidence given. Never invent mileage, failure rates, costs, part numbers or causes.
- title: what goes wrong, in the words an owner would use ("Brakes feel soft and the pedal sinks", "AC stops blowing cold"). Not the NHTSA category name. Max 60 characters, sentence case, no period.
- part_name: the specific part that fails, as a mechanic would name it, plain words first ("Front lower control arm bushing", "AC compressor clutch"). If a recall is the main issue, name the recalled part ("Driver airbag inflator"). Never a part number or brand.
- symptom: one sentence, what the driver hears, feels or sees before or when it fails.
- strands_driver: true only if this failure commonly leaves the car undrivable or unsafe to keep driving (stalls, won't start, overheats, loses brakes or steering, transmission stops moving the car). Towed counts are a strong hint.
- causes_crash_or_fire: true only if several excerpts describe this failure itself causing a crash or a fire (brakes failed and the car hit something, an engine fire). False when the crash happened for another reason and the complaint is about how the part behaved during or after it (airbags not deploying, seat belts not locking, damage found after a collision).
- diy_friendly: true only if a typical owner with basic hand tools could replace the part in a driveway in an afternoon (bulbs, wipers, batteries, filters, sensors, simple bolt-on parts). False for transmissions, internal engine work, airbags, anything needing special tools, lifts or programming.
- related_bulletins: only IDs from the bulletins listed under that component, and only ones about the same failure. Ignore bulletins about tools, software procedures or unrelated problems.
- include: false when the complaints do not point at a consistent failing part (mixed unrelated gripes, driver error, crash damage stories, dealer complaints), or when there are no complaints.
- Recalls are listed separately on the page. When a component has recalls, also fill recall_title, recall_part_name and recall_symptom for the recalled defect (several recalls for the same part, like airbag inflator recalls, become one entry; if the recalls cover different parts, describe the most serious one). recall_title says what the defect does ("Driver airbag inflator can rupture in a crash"). Set complaints_match_recall to true only if most complaint excerpts are about that recalled defect. With no recalls, leave the recall fields empty and complaints_match_recall false.
- The other fields (title, part_name, symptom...) describe the most common failure in the COMPLAINTS. When complaints_match_recall is true they may repeat the recall wording.
- Voice: blunt about the car, never alarmist. No hype, no exclamation marks, no em dashes.
Return one entry per component given, in the same order.`;

function render(vehicle: string, ev: YearEvidence): string {
  const parts = ev.candidates.map((c, i) => {
    const lines = [
      `## ${i + 1}. Component: ${c.component}`,
      `Complaints: ${c.complaintCount} (${Math.round(c.share * 100)}% of this year's), towed: ${c.towedCount}, crash or fire: ${c.crashFireCount}`,
      c.milesReported >= 5 ? `Reported mileage at failure, middle half: ${c.milesLow}-${c.milesHigh} (from ${c.milesReported} reports)` : "",
    ];
    if (c.recalls.length) {
      lines.push("Recalls:");
      for (const r of c.recalls) lines.push(`- ${r.campaign} [${r.component}]: ${r.summary.slice(0, 500)}`);
    }
    if (c.bulletins.length) {
      lines.push("Manufacturer bulletins:");
      for (const b of c.bulletins) lines.push(`- ${b.id} (${b.type}): ${b.summary.slice(0, 300)}`);
    }
    if (c.samples.length) {
      lines.push("Owner complaint excerpts:");
      for (const s of c.samples) lines.push(`- ${s}`);
    }
    return lines.filter(Boolean).join("\n");
  });
  return `Vehicle: ${vehicle}\nTotal complaints this year: ${ev.totalComplaints}\n\n${parts.join("\n\n")}`;
}

export type WordingResult = { issues: IssueWording[]; inputTokens: number; outputTokens: number };

export async function writeWording(client: Anthropic, vehicle: string, ev: YearEvidence): Promise<WordingResult> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(Wording) },
    system: SYSTEM,
    messages: [{ role: "user", content: render(vehicle, ev) }],
  });
  if (response.stop_reason === "refusal") throw new Error(`Claude declined the request for ${vehicle}`);
  if (response.stop_reason === "max_tokens") throw new Error(`Claude's answer was cut off for ${vehicle}`);
  const parsed = response.parsed_output;
  if (!parsed) throw new Error(`Claude returned unreadable wording for ${vehicle}`);

  // Keep only answers for components we sent, and only bulletin IDs we sent.
  const issues: IssueWording[] = [];
  for (const c of ev.candidates) {
    const w = parsed.issues.find((x) => x.component.trim().toUpperCase() === c.component);
    if (!w) throw new Error(`Claude skipped ${c.component} for ${vehicle}`);
    const ids = new Set(c.bulletins.map((b) => b.id));
    issues.push({
      ...w,
      component: c.component,
      include: c.complaintCount > 0 && w.include,
      complaints_match_recall: c.recalls.length > 0 && w.complaints_match_recall,
      title: w.title.replace(/\.$/, "").slice(0, 80),
      recall_title: w.recall_title.replace(/\.$/, "").slice(0, 80),
      related_bulletins: w.related_bulletins.filter((id) => ids.has(id)),
    });
  }
  return { issues, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
}

/** Placeholder wording for test runs without a Claude key. Never written to the database. */
export function placeholderWording(ev: YearEvidence): IssueWording[] {
  return ev.candidates.map((c) => ({
    component: c.component,
    include: c.complaintCount > 0,
    title: `[draft] ${c.component.toLowerCase()}`,
    part_name: "[needs Claude pass]",
    symptom: "[needs Claude pass]",
    strands_driver: c.complaintCount > 0 && c.towedCount / c.complaintCount >= 0.2,
    causes_crash_or_fire: true,
    diy_friendly: false,
    related_bulletins: [],
    complaints_match_recall: false,
    recall_title: c.recalls.length ? `[draft] ${c.component.toLowerCase()} recall` : "",
    recall_part_name: c.recalls.length ? "[needs Claude pass]" : "",
    recall_symptom: c.recalls.length ? "[needs Claude pass]" : "",
  }));
}
