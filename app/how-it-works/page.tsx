import type { Metadata } from "next";
import Link from "next/link";
import { NHTSA_RECALLS_URL, SITE_URL } from "@/lib/site";
import { DIFFICULTY_LABEL } from "@/lib/library";
import { JOBS } from "@/scripts/library/jobs";
import { MIN_COMPLAINTS, RULES } from "@/scripts/library/urgency";

// The method page (Sam, 13 Dec 2026). Search engines and AI answer engines trust a source that
// says where its numbers come from. Every rule below is read from the code that applies it
// (RULES in scripts/library/urgency.ts, JOBS in scripts/library/jobs.ts), so the page can't drift
// from what the site does. Only describe what is live: no parts here until they ship.

export const metadata: Metadata = {
  title: "How Tuunup Ranks Car Problems",
  description: "Where Tuunup's car problem data comes from, how problems are grouped by generation, the fixed rules behind Replace now, Plan for it and Watch it, and how repair difficulty is rated.",
  alternates: { canonical: "/how-it-works" },
};

const UPDATED = "December 2026";
const pct = (n: number) => `${Math.round(n * 100)}%`;

const FAQ = [
  {
    q: "Where does Tuunup get its car problem data?",
    a: "From the National Highway Traffic Safety Administration (NHTSA), the US vehicle safety agency. Tuunup uses three of its public datasets: complaints filed by owners, recalls, and the service bulletins carmakers send to their dealers.",
  },
  {
    q: "How does Tuunup decide how urgent a problem is?",
    a: `With a fixed formula, never by AI. Replace now: owners report the failure itself causing crashes or fires. Plan for it: it leaves drivers stranded, makes up ${pct(RULES.highShare)} or more of the generation's complaints, or the carmaker issued a service bulletin about it. Watch it: everything else.`,
  },
  {
    q: "How does Tuunup rate how hard a repair is?",
    a: `Each problem is matched by the part that fails to one of ${JOBS.length} repair jobs we wrote by hand, each rated ${DIFFICULTY_LABEL.diy_easy}, ${DIFFICULTY_LABEL.diy_moderate}, ${DIFFICULTY_LABEL.professional} or ${DIFFICULTY_LABEL.pro_safety}. ${DIFFICULTY_LABEL.pro_safety} covers airbags, seat belts, the brake hydraulics, steering racks and shafts, high voltage and fuel under pressure, where a mistake you can't see shows up in an emergency. A problem we can't match gets no rating rather than a guess.`,
  },
  {
    q: "Does a listed problem mean my car has it?",
    a: "No. Tuunup describes a model of car, not your car. Use it to know what to ask about, and have a qualified mechanic inspect your car.",
  },
];

export default function HowItWorksPage() {
  const ld = [
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "How it works", item: `${SITE_URL}/how-it-works` },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <main className="wrap narrow">
      {ld.map((s, k) => (
        <script key={k} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s).replace(/</g, "\\u003c") }} />
      ))}
      <div className="veh">
        <p className="eyebrow">Updated {UPDATED}</p>
        <h1 className="display">How Tuunup ranks car problems</h1>
        <p className="answer">
          Every problem on Tuunup comes from public records filed with NHTSA, the US vehicle safety agency. We count them,
          group them by the part that failed, and label each one by how soon it may need attention, using fixed rules
          that are the same for every car.
        </p>
      </div>

      <div className="prose" style={{ paddingBlock: 32 }}>
        <h2>Where the data comes from</h2>
        <ul>
          <li><b>Owner complaints.</b> Reports owners file with NHTSA when something goes wrong, often with the mileage at the time and whether the car had to be towed.</li>
          <li><b>Recalls.</b> Safety defects the carmaker has agreed to fix for free.</li>
          <li><b>Service bulletins.</b> Repair instructions carmakers send their dealers when a known problem keeps coming up.</li>
        </ul>
        <p>Complaints are filed by the public and aren&apos;t verified by NHTSA or by us, so we treat them as a pattern to notice, not proof about any one car.</p>

        <h2>Problems are grouped by generation</h2>
        <p>
          Cars from the same generation (model years built on the same design) share most of their parts, so they share
          most of their problems. We pool the complaints for a whole generation to find its problems, then list each one on
          every year of that generation with that year&apos;s own complaint count. A problem needs at least{" "}
          {MIN_COMPLAINTS} complaints across the generation to be listed.
        </p>

        <h2>How urgency is decided</h2>
        <p>Urgency comes from a fixed formula, never from AI, and it&apos;s set once per generation so a label never flips between sister years.</p>
        <ul>
          <li><b>Replace now:</b> owners report the failure itself causing crashes or fires ({RULES.fireMin}+ fire reports, or {RULES.crashMin}+ crash reports making up at least {pct(RULES.crashShare)} of that problem&apos;s complaints), and their own descriptions confirm the part caused it.</li>
          <li><b>Plan for it:</b> it leaves drivers stranded, it makes up {pct(RULES.highShare)} or more of the generation&apos;s complaints, or the carmaker issued a service bulletin about it.</li>
          <li><b>Watch it:</b> everything else. Within each level, problems are sorted by how many owners reported them.</li>
        </ul>

        <h2>Recalls get their own box</h2>
        <p>
          A recall says a fix was issued for a model year, not whether your car still needs it. So recalls sit in their own
          box on each page, apart from the main list. A recall is marked Replace now only when NHTSA says to park the car, or{" "}
          {RULES.recallReports}+ owners report the recalled failure. Check whether yours is done with your VIN at{" "}
          <a href={NHTSA_RECALLS_URL}>nhtsa.gov/recalls</a>.
        </p>

        <h2>Extended warranties</h2>
        <p>
          Carmakers sometimes agree to cover one part for longer than the original warranty, and file the document with
          NHTSA. We read each document ourselves before listing it, link
          to it, and stop showing a program once the car is too old for it. Your engine, build date and mileage can still
          rule your car out, so have a dealer check your VIN. Our list doesn&apos;t include every program.
        </p>

        <h2>How hard is the repair</h2>
        <p>
          We wrote {JOBS.length} repair jobs by hand and match each problem to one by the part that fails. Each job has a
          difficulty, a typical time range and the tools it needs. No AI is involved, and a problem we can&apos;t match gets no
          rating rather than a guess.
        </p>
        <ul>
          <li><b>{DIFFICULTY_LABEL.diy_easy}:</b> basic hand tools, about an hour, little to go wrong.</li>
          <li><b>{DIFFICULTY_LABEL.diy_moderate}:</b> jack stands and a fuller toolset, an afternoon. A mistake costs money, rarely safety.</li>
          <li><b>{DIFFICULTY_LABEL.professional}:</b> a lift, special tools, programming with a scan tool, or opening up the engine or transmission.</li>
          <li><b>{DIFFICULTY_LABEL.pro_safety}:</b> airbags, seat belts, anything that opens the brake hydraulics (calipers included), steering racks and shafts, high voltage and fuel under pressure. A mistake you can&apos;t see shows up in an emergency, so we say leave it to a shop even where some owners do it themselves.</li>
        </ul>
        <p>
          Times are typical ranges for a car with no seized bolts. A V6 tucked under the windshield takes far longer than a
          four-cylinder with room around it, so treat them as a guide, not a quote.
        </p>

        <h2>What AI does, and doesn&apos;t do</h2>
        <p>
          AI software reads the owner complaints and writes each problem in plain English, and confirms two facts it reads in
          them: whether the failure strands drivers, and whether it caused the crash or fire. It never sets urgency or repair
          difficulty, counts anything, or picks parts. The wording can still be wrong, which is one more reason to have a mechanic look.
        </p>

        <h2>Comparing model years</h2>
        <p>
          When a page says one year drew more complaints than another, that is a count, not a verdict. More cars sold and more
          years on the road both mean more reports, so we never call a year reliable, best or worst.
        </p>

        <h2>Questions</h2>
        <div className="faq">
          {FAQ.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
        </div>

        <p>See the full <Link href="/terms">terms of use</Link>.</p>
      </div>
    </main>
  );
}
