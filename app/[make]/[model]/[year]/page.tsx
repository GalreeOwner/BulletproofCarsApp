import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DoneBox from "./DoneBox";
import {
  carPath, findModel, getCatalog, getGenerations, getIssues, miles, MIN_ISSUES_TO_INDEX, vehicleName,
  type Issue, type ModelEntry,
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
  const [all, gens] = await Promise.all([getIssues(e.model.id, year), getGenerations(e.model.id)]);
  const issues = all.filter((i) => !i.has_recall);
  const recalls = all.filter((i) => i.has_recall);
  const gen = gens.find((g) => year >= g.year_start && year <= g.year_end) ?? null;
  const updated = all.reduce((m, i) => (i.updated_at > m ? i.updated_at : m), "");
  return { e, year, issues, recalls, gen, updated };
}
type Data = NonNullable<Awaited<ReturnType<typeof load>>>;

// Titles often contain their own "and", so items are separated with semicolons.
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join("; ")}; and ${xs[xs.length - 1]}`);
// "Steering feels sticky" → "steering feels sticky", but "AC stops blowing cold" and "ABS light" keep their capitals.
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** The first sentence answers the search outright; the FAQ and meta description reuse it, word for word. */
function answers(d: Data) {
  const v = vehicleName(d.e, d.year);
  const top = [...d.issues].sort((a, b) => b.complaint_count - a.complaint_count).slice(0, 3).map((i) => lower(i.title));
  const common = top.length
    ? `The most reported problems on the ${v} are: ${list(top)}. These come from owner complaints filed with NHTSA, the US vehicle safety agency.`
    : `Owners have reported few problems for the ${v} to NHTSA so far.`;
  const recalls = d.recalls.length
    ? `Yes. NHTSA lists ${d.recalls.length} recall${d.recalls.length > 1 ? "s" : ""} for the ${v}: ${list(d.recalls.map((r) => lower(r.title)))}. Recall repairs are free at the dealer. Check whether your car still needs one with your VIN at nhtsa.gov/recalls.`
    : `NHTSA lists no recalls for the ${v}. You can confirm with your VIN at nhtsa.gov/recalls.`;
  return { v, common, recalls };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = await load(await params);
  if (!d) return {};
  const v = vehicleName(d.e, d.year);
  const r = d.recalls.length ? ` and ${d.recalls.length} recall${d.recalls.length > 1 ? "s" : ""}` : "";
  return {
    title: `${v} Common Problems & Parts to Replace`,
    description: `${d.issues.length} known problems${r} on the ${v}, ranked by how soon to deal with them, from owner complaints filed with NHTSA.`,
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

function IssueItem({ i, d }: { i: Issue; d: Data }) {
  const [cls, label] = BADGE[i.urgency];
  return (
    <li className="item" id={`issue-${i.id}`}>
      <DoneBox id={i.id} label={i.title} />
      <div className="item-body">
        <div className="item-top">
          <span className={`badge ${cls}`}>{label}</span>
          {i.strands_driver && <span className="tag">Can leave you stranded</span>}
          {i.diy_friendly && <span className="tag">DIY friendly</span>}
        </div>
        <h3>{i.title}</h3>
        <p className="part">{i.part_name}</p>
        <p className="symptom">{i.symptom}</p>
        <Evidence i={i} d={d} />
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
      mainEntity: [
        { "@type": "Question", name: `What are the most common problems on the ${a.v}?`, acceptedAnswer: { "@type": "Answer", text: a.common } },
        { "@type": "Question", name: `Does the ${a.v} have recalls?`, acceptedAnswer: { "@type": "Answer", text: a.recalls } },
      ],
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
  const { e, year, issues, recalls } = d;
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
        <h1 className="display">{a.v}</h1>
        <div className="stats">
          <span><b>{issues.length}</b> known problem{issues.length === 1 ? "" : "s"}</span>
          {recalls.length > 0 && <span><a href="#recalls"><b>{recalls.length}</b> recall{recalls.length > 1 ? "s" : ""} issued</a></span>}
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
          <div><h3>What are the most common problems on the {a.v}?</h3><p>{a.common}</p></div>
          <div><h3>Does the {a.v} have recalls?</h3><p>{a.recalls}</p></div>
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
