import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DoneBox from "./DoneBox";
import {
  carPath, DIFFICULTY_LABEL, findModel, getCatalog, getGenerations, getIssues, getWarranties, miles, MIN_ISSUES_TO_INDEX, repairTime, systemOf, vehicleName, warrantyTerm,
  type Issue, type ModelEntry, type Warranty,
} from "@/lib/library";
import { NHTSA_RECALLS_URL, SITE_URL } from "@/lib/site";

export const revalidate = 86400;

type Params = { params: Promise<{ make: string; model: string; year: string }> };

const BADGE = { 1: ["u1", "Replace now"], 2: ["u2", "Plan for it"], 3: ["u3", "Watch it"] } as const;

export async function generateStaticParams() {
  const catalog = await getCatalog();
  return catalog.flatMap((e) => e.years.map((y) => ({ make: e.make.slug, model: e.model.slug, year: String(y.year) })));
}

async function load(p: Awaited<Params["params"]>) {
  const year = Number(p.year);
  if (!/^\d{4}$/.test(p.year)) return null;
  const e = await findModel(p.make, p.model);
  if (!e || !e.years.some((y) => y.year === year)) return null;
  const [all, gens, warranties] = await Promise.all([getIssues(e.model.id, year), getGenerations(e.model.id), getWarranties(e.model.id, year)]);
  const issues = all.filter((i) => !i.has_recall);
  const recalls = all.filter((i) => i.has_recall);
  const gen = gens.find((g) => year >= g.year_start && year <= g.year_end) ?? null;
  const updated = all.reduce((m, i) => (i.updated_at > m ? i.updated_at : m), "");
  return { e, year, issues, recalls, warranties, gen, updated };
}
type Data = NonNullable<Awaited<ReturnType<typeof load>>>;

// Titles often contain their own "and", so items are separated with semicolons.
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join("; ")}; and ${xs[xs.length - 1]}`);
// "Steering feels sticky" → "steering feels sticky"; "AC", "ABS" and "EcoBoost" keep their capitals.
const lower = (s: string) => (/^[A-Z](?:[a-z]*(?=[\s,]|$)|[a-z]+(?=[:-]))/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
const reports = (n: number) => `${miles(n)} owner report${n === 1 ? "" : "s"}`;
// The systems people search by name most ("2016 Civic transmission problems") get their question first.
const SEARCHED_FIRST = ["Transmission", "Engine and cooling"];

/**
 * The page's answers, written from the data only. The first answers the search outright; it is also
 * the meta description's source. Every answer appears on the page and, word for word, in the FAQ markup.
 */
function answers(d: Data) {
  const v = vehicleName(d.e, d.year);
  const top = [...d.issues].sort((a, b) => b.complaint_count - a.complaint_count).slice(0, 3).map((i) => lower(i.title));
  const common = top.length
    ? `The most reported problems on the ${v} are: ${list(top)}. These come from owner complaints filed with NHTSA, the US vehicle safety agency.`
    : `Owners have reported few problems for the ${v} to NHTSA so far.`;
  const recalls = d.recalls.length
    ? `Yes. NHTSA lists ${d.recalls.length} recall${d.recalls.length > 1 ? "s" : ""} for the ${v}: ${list(d.recalls.map((r) => lower(r.title)))}. Recall repairs are free at the dealer. Check whether your car still needs one with your VIN at nhtsa.gov/recalls.`
    : `NHTSA lists no recalls for the ${v}. You can confirm with your VIN at nhtsa.gov/recalls.`;
  const faq: { q: string; a: string }[] = [
    { q: `What are the most common problems on the ${v}?`, a: common },
    { q: `Does the ${v} have recalls?`, a: recalls },
  ];

  // "2017 CR-V extended warranty". Asked only when there is one: our list is not every program ever run.
  if (d.warranties.length) faq.push({
    q: `Does the ${v} have an extended warranty?`,
    a: `On some parts, for some cars. ${d.e.make.name} extended the cover on: ${list(d.warranties.map((w) => `${lower(w.part)} (${warrantyTerm(w)})`))}. Time counts from the day the car was first sold. Your engine, build date and mileage can rule it out, so ask a ${d.e.make.name} dealer to check your VIN before you pay for the repair.`,
  });

  // "Does the 2016 Honda Civic have transmission problems?"
  const bySystem = new Map<string, Issue[]>();
  for (const i of d.issues) bySystem.set(systemOf(i.nhtsa_component), [...(bySystem.get(systemOf(i.nhtsa_component)) ?? []), i]);
  const total = (xs: Issue[]) => xs.reduce((n, i) => n + i.complaint_count, 0);
  const systems = [...bySystem.entries()]
    .filter(([, xs]) => total(xs) > 0)
    .sort(([a, xa], [b, xb]) => (SEARCHED_FIRST.includes(b) ? 1 : 0) - (SEARCHED_FIRST.includes(a) ? 1 : 0) || total(xb) - total(xa))
    .slice(0, 3);
  for (const [system, xs] of systems) {
    const named = xs.filter((i) => i.complaint_count > 0).sort((a, b) => b.complaint_count - a.complaint_count).slice(0, 3).map((i) => `${lower(i.title)} (${reports(i.complaint_count)})`);
    faq.push({ q: `Does the ${v} have ${system.toLowerCase()} problems?`, a: `Yes. Owners of the ${v} report: ${list(named)}.` });
  }

  // "2016 Civic problems at 100k miles"
  // The four most reported problems that have mileage, in the order they tend to show up.
  const withMiles = d.issues.filter((i) => i.miles_low && i.miles_high && i.complaint_count > 0)
    .sort((a, b) => b.complaint_count - a.complaint_count).slice(0, 4)
    .sort((a, b) => a.miles_low! - b.miles_low!);
  if (withMiles.length >= 2) faq.push({
    q: `At what mileage do problems show up on the ${v}?`,
    a: `Going by the mileage owners gave when they reported them: ${list(withMiles.map((i) => `${lower(i.title)} usually at ${miles(i.miles_low!)}–${miles(i.miles_high!)} miles`))}.`,
  });

  // "Can I fix my 2016 Civic myself?" Only the problems our job list rates DIY, never a guess.
  const diy = d.issues.filter((i) => i.complaint_count > 0 && (i.job?.difficulty === "diy_easy" || i.job?.difficulty === "diy_moderate"))
    .sort((a, b) => b.complaint_count - a.complaint_count).slice(0, 4);
  if (diy.length) faq.push({
    q: `Which ${v} problems can you fix yourself?`,
    a: `Going by our repair difficulty ratings, ${diy.length === 1 ? "this is a home job" : "these are home jobs"}: ${list(diy.map((i) => `${lower(i.title)} (${DIFFICULTY_LABEL[i.job!.difficulty]}, about ${repairTime(i.job!.time_minutes_low, i.job!.time_minutes_high)})`))}. Each problem on this page shows its rating. Anything marked Pro only: safety involves brakes, steering, airbags, seat belts, high voltage or fuel under pressure, so leave it to a shop.`,
  });

  // "Is the 2016 Civic a good year?" Answered as a comparison of report counts, never a verdict.
  const ranked = [...d.e.years].filter((y) => y.reports > 0).sort((a, b) => b.reports - a.reports);
  const pos = ranked.findIndex((y) => y.year === d.year);
  const name = `${d.e.make.name} ${d.e.model.name}`;
  if (ranked.length > 2 && pos >= 0) faq.push({
    q: `How does the ${d.year} compare with other ${name} years?`,
    a: `Owners filed ${miles(ranked[pos].reports)} complaints about the known problems on the ${v}, the ${pos === 0 ? "most" : pos === ranked.length - 1 ? "fewest" : `${ordinal(pos + 1)} most`} of the ${ranked.length} ${name} years we cover${pos === 0 ? "" : ` (the ${ranked[0].year} had the most)`}. More cars sold and more years on the road both mean more reports, so use this as a guide, not a verdict.`,
  });

  return { v, common, top, faq };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = await load(await params);
  if (!d) return {};
  const { v, top } = answers(d);
  const r = d.recalls.length ? ` & ${d.recalls.length} Recall${d.recalls.length > 1 ? "s" : ""}` : "";
  return {
    title: `${v} Problems: ${d.issues.length} Known Issue${d.issues.length === 1 ? "" : "s"}${r}`,
    description: top.length
      ? `Most reported ${v} problems: ${list(top)}. Plus ${d.recalls.length || "no"} recall${d.recalls.length === 1 ? "" : "s"}. Ranked by how soon to fix them, with typical mileage.`
      : `Known problems and recalls on the ${v}, from owner complaints filed with NHTSA.`,
    alternates: { canonical: carPath(d.e, d.year) },
    robots: d.issues.length >= MIN_ISSUES_TO_INDEX ? undefined : { index: false, follow: true },
  };
}

function Evidence({ i, d }: { i: Issue; d: Data }) {
  const parts = [
    i.complaint_count > 0
      ? `${miles(i.complaint_count)} owner report${i.complaint_count > 1 ? "s" : ""} for ${d.year}`
      : `Reported on other ${d.gen ? `${d.gen.name} ` : ""}years`,
    i.miles_low && i.miles_high ? `usually at ${miles(i.miles_low)}–${miles(i.miles_high)} mi` : "",
    i.tsb_numbers.length ? `${i.tsb_numbers.length} service bulletin${i.tsb_numbers.length > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  return <p className="evidence">{parts.join(" · ")}</p>;
}

function Repair({ job }: { job: NonNullable<Issue["job"]> }) {
  return (
    <p className="repair">
      <span className={`tag level-${job.difficulty}`}>{DIFFICULTY_LABEL[job.difficulty]}</span>
      <span>{job.title} · about {repairTime(job.time_minutes_low, job.time_minutes_high)} · {job.tools}</span>
    </p>
  );
}

function IssueItem({ i, d }: { i: Issue; d: Data }) {
  const [cls, label] = BADGE[i.urgency];
  return (
    <li className="item" id={`issue-${i.id}`}>
      <DoneBox id={i.id} label={i.title} />
      <div className="item-body">
        <div className="item-top">
          <span className={`badge ${cls}`}>{label}</span>
          {i.strands_driver && <span className="tag">Can leave you stranded</span>}
          {d.warranties.some((w) => w.issue_id === i.id) && <a className="tag covered" href="#warranties">May be covered</a>}
        </div>
        <h3>{i.title}</h3>
        <p className="part">{systemOf(i.nhtsa_component)} · {i.part_name}</p>
        <p className="symptom">{i.symptom}</p>
        <Evidence i={i} d={d} />
        {i.job && <Repair job={i.job} />}
      </div>
    </li>
  );
}

function WarrantyItem({ w, make }: { w: Warranty; make: string }) {
  return (
    <li className="item">
      <div className="item-body">
        <h3>{w.part}</h3>
        <p className="symptom">{w.covers}</p>
        <p className="symptom">
          <b>{make} {w.pays_percent < 100 ? `pays ${w.pays_percent}% of this repair` : "covers this"} for {warrantyTerm(w)}.</b>{" "}
          {w.conditions}
        </p>
        <p className="evidence"><a href={w.source_url}>{make}&apos;s document at NHTSA (PDF)</a></p>
      </div>
    </li>
  );
}

function RecallItem({ r, year }: { r: Issue; year: number }) {
  return (
    <li className="item">
      <div className="item-body">
        <div className="item-top">
          {r.urgency === 1 && <span className="badge u1">Replace now</span>}
          <span className="tag recall">Recall</span>
        </div>
        <h3>{r.title}</h3>
        <p className="part">{r.part_name}</p>
        <p className="symptom">{r.symptom}</p>
        <p className="evidence">
          Campaign {r.recall_campaigns.join(", ")}
          {r.complaint_count > 0 ? ` · ${miles(r.complaint_count)} owner report${r.complaint_count > 1 ? "s" : ""} for ${year}` : ""}
        </p>
      </div>
    </li>
  );
}

function jsonLd(d: Data, a: ReturnType<typeof answers>) {
  const url = (p: string) => `${SITE_URL}${p}`;
  return [
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: url("/") },
        { "@type": "ListItem", position: 2, name: d.e.make.name, item: url(`/${d.e.make.slug}`) },
        { "@type": "ListItem", position: 3, name: `${d.e.make.name} ${d.e.model.name}`, item: url(carPath(d.e)) },
        { "@type": "ListItem", position: 4, name: String(d.year), item: url(carPath(d.e, d.year)) },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "ItemList", name: `${a.v} known problems`,
      itemListElement: d.issues.map((i, k) => ({ "@type": "ListItem", position: k + 1, name: i.title })),
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
}

function OtherYears({ e, year, d }: { e: ModelEntry; year: number; d: Data }) {
  const idx = e.years.findIndex((y) => y.year === year);
  const prev = e.years[idx - 1], next = e.years[idx + 1];
  const sisters = d.gen ? e.years.filter((y) => y.year >= d.gen!.year_start && y.year <= d.gen!.year_end) : [];
  return (
    <div className="body">
      {sisters.length > 1 && (
        <div style={{ display: "grid", gap: 10 }}>
          <p className="muted" style={{ fontSize: 14 }}>
            The {d.gen!.name} {e.model.name} ({d.gen!.year_start}–{d.gen!.year_end}) shares most of its parts across these years.
          </p>
          <div className="years">
            {sisters.map((y) => y.year === year
              ? <span key={y.year} aria-current="page">{y.year}</span>
              : <Link key={y.year} href={carPath(e, y.year)}>{y.year}</Link>)}
          </div>
        </div>
      )}
      <div className="pager">
        {prev ? <Link href={carPath(e, prev.year)}>← {vehicleName(e, prev.year)}</Link> : <span />}
        {next ? <Link href={carPath(e, next.year)}>{vehicleName(e, next.year)} →</Link> : <span />}
      </div>
      <p><Link href={carPath(e)}>Every {e.make.name} {e.model.name} year</Link> · <Link href={`/${e.make.slug}`}>All {e.make.name} models</Link></p>
    </div>
  );
}

export default async function YearPage({ params }: Params) {
  const d = await load(await params);
  if (!d) notFound();
  const { e, year, issues, recalls, warranties } = d;
  const a = answers(d);
  const urgentRecalls = recalls.filter((r) => r.urgency === 1).length;
  const updated = d.updated ? new Date(d.updated).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "";
  let n = 0;

  return (
    <main className="wrap">
      {jsonLd(d, a).map((s, k) => (
        <script key={k} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s).replace(/</g, "\\u003c") }} />
      ))}

      <div className="veh">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span>/</span>
          <Link href={`/${e.make.slug}`}>{e.make.name}</Link><span>/</span>
          <Link href={carPath(e)}>{e.model.name}</Link><span>/</span><span>{year}</span>
        </nav>
        <p className="eyebrow">Common problems · parts to replace</p>
        <h1 className="display">{a.v} problems</h1>
        <div className="stats">
          <span><b>{issues.length}</b> known problem{issues.length === 1 ? "" : "s"}</span>
          {recalls.length > 0 && <span><a href="#recalls"><b>{recalls.length}</b> recall{recalls.length > 1 ? "s" : ""} issued</a></span>}
          {warranties.length > 0 && <span><a href="#warranties"><b>{warranties.length}</b> extended warrant{warranties.length > 1 ? "ies" : "y"}</a></span>}
          {updated && <span>Updated {updated}</span>}
        </div>
        <p className="answer">{a.common}</p>
        {urgentRecalls > 0 && (
          <p className="muted" style={{ fontSize: 14 }}>
            <span className="badge u1" style={{ marginRight: 8 }}>Replace now</span>
            {urgentRecalls === 1 ? "One recall on this car is" : `${urgentRecalls} recalls on this car are`} serious. <a href="#recalls">See recalls</a>.
          </p>
        )}
      </div>

      {issues.length > 0 && (
        <section className="sec" aria-labelledby="problems-h">
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id="problems-h">Known problems</h2>
            <p>Ranked by how soon to deal with them. Tick off what you&apos;ve already replaced.</p>
          </header>
          <div className="body">
            <ul className="list">{issues.map((i) => <IssueItem key={i.id} i={i} d={d} />)}</ul>
            <p className="muted" style={{ fontSize: 13 }}>
              Based on what owners reported to NHTSA for this model year. It can&apos;t tell you what is wrong with your car; a mechanic can.
            </p>
          </div>
        </section>
      )}

      {warranties.length > 0 && (
        <section className="sec" id="warranties" aria-labelledby="warranties-h">
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id="warranties-h">Extended warranties</h2>
          </header>
          <div className="body">
            <div className="recalls covered">
              <p>
                Carmakers sometimes cover one part for longer than the original warranty. These may still apply to
                a {a.v}, counted from the day it was first sold. Ask a {e.make.name} dealer to check your VIN before you
                pay for the repair. If you already paid, ask about a refund.
              </p>
              <ul>{warranties.map((w) => <WarrantyItem key={w.slug} w={w} make={e.make.name} />)}</ul>
            </div>
          </div>
        </section>
      )}

      {recalls.length > 0 && (
        <section className="sec" id="recalls" aria-labelledby="recalls-h">
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id="recalls-h">Recalls</h2>
          </header>
          <div className="body">
            <div className="recalls">
              <p>
                A recall means the carmaker fixes it free at any dealer. These were issued for the {year} model year, but many
                cars have already had the fix. Check yours with your VIN at <a href={NHTSA_RECALLS_URL}>nhtsa.gov/recalls</a>.
              </p>
              <ul>{recalls.map((r) => <RecallItem key={r.id} r={r} year={year} />)}</ul>
            </div>
          </div>
        </section>
      )}

      <section className="sec" aria-labelledby="faq-h">
        <header><span className="num">#{++n}</span><h2 className="display" id="faq-h">Questions</h2></header>
        <div className="body faq">
          {a.faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
        </div>
      </section>

      <section className="sec" aria-labelledby="years-h">
        <header><span className="num">#{++n}</span><h2 className="display" id="years-h">Other years</h2></header>
        <OtherYears e={e} year={year} d={d} />
      </section>

      <p className="eyebrow" style={{ paddingTop: 24 }}>
        Source: NHTSA owner complaints, recalls and manufacturer service bulletins{updated ? ` · Updated ${updated}` : ""}
      </p>
    </main>
  );
}
