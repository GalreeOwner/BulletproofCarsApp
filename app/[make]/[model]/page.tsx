import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { carPath, findModel, getCatalog, getGenerations, getModelProblems, miles, vehicleName, type ModelEntry } from "@/lib/library";
import { SITE_URL } from "@/lib/site";

export const revalidate = 86400;

type Params = { params: Promise<{ make: string; model: string }> };

export async function generateStaticParams() {
  const catalog = await getCatalog();
  return catalog.map((e) => ({ make: e.make.slug, model: e.model.slug }));
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join("; ")}; and ${xs[xs.length - 1]}`);
const lower = (s: string) => (/^[A-Z][a-z]*(?=[\s,]|$)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const reports = (n: number) => `${miles(n)} owner report${n === 1 ? "" : "s"}`;
const CAVEAT = "More cars sold and more years on the road both mean more reports, so use this as a guide, not a verdict.";

/**
 * Answers for "Honda Civic problems", "Honda Civic years to avoid" and "best year Civic", from report
 * counts only. Shown on the page and, word for word, in the FAQ markup.
 */
async function answers(e: ModelEntry) {
  const name = vehicleName(e);
  const rows = await getModelProblems(e.model.id);
  // The same problem keeps its title across a generation's years, so add its counts up by title.
  const byTitle = new Map<string, { title: string; n: number; years: number[] }>();
  for (const r of rows) {
    const t = byTitle.get(r.title) ?? { title: r.title, n: 0, years: [] };
    t.n += r.complaint_count;
    if (r.complaint_count > 0) t.years.push(r.year);
    byTitle.set(r.title, t);
  }
  const top = [...byTitle.values()].filter((t) => t.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
  const span = (ys: number[]) => { const s = [...ys].sort(); return s.length > 1 ? `${s[0]}–${s[s.length - 1]}` : `${s[0]}`; };
  const ranked = e.years.filter((y) => y.reports > 0).sort((a, b) => b.reports - a.reports);
  const most = ranked.slice(0, 3);
  const fewest = ranked.length > 5 ? ranked.slice(-3).reverse() : [];

  const common = top.length
    ? `The most reported ${name} problems are: ${list(top.slice(0, 3).map((t) => `${lower(t.title)} (${span(t.years)})`))}. These come from owner complaints filed with NHTSA, the US vehicle safety agency.`
    : `Owners have reported few problems for the ${name} to NHTSA so far.`;
  const faq: { q: string; a: string }[] = [{ q: `What are the most common ${name} problems?`, a: common }];
  if (most.length >= 2) faq.push({
    q: `Which ${name} years have the most problems?`,
    a: `Going by owner complaints about known problems, the ${list(most.map((y) => `${y.year} (${reports(y.reports)})`))} drew the most. ${CAVEAT} Check each year's list before you buy.`,
  });
  if (fewest.length) faq.push({
    q: `Which ${name} years have the fewest reported problems?`,
    a: `Of the years we cover, the ${list(fewest.map((y) => `${y.year} (${reports(y.reports)})`))} drew the fewest complaints. Newer years have had less time to collect reports. ${CAVEAT}`,
  });
  return { name, top, most, fewest, common, faq, span };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const e = await findModel(p.make, p.model);
  if (!e) return {};
  const a = await answers(e);
  const first = e.years[0].year, last = e.years[e.years.length - 1].year;
  return {
    title: `${a.name} Problems by Year (${first}–${last}) & Years to Avoid`,
    description: a.top.length
      ? `Most reported ${a.name} problems: ${list(a.top.slice(0, 3).map((t) => lower(t.title)))}. See which years drew the most complaints, with recalls for every year ${first}–${last}.`
      : `Known problems and recalls for every ${a.name} from ${first} to ${last}, from owner complaints filed with NHTSA.`,
    alternates: { canonical: carPath(e) },
  };
}

export default async function ModelPage({ params }: Params) {
  const p = await params;
  const e = await findModel(p.make, p.model);
  if (!e) notFound();
  const [gens, a] = await Promise.all([getGenerations(e.model.id), answers(e)]);
  const byYear = new Map(e.years.map((y) => [y.year, y]));
  const groups = gens
    .map((g) => ({ g, years: e.years.filter((y) => y.year >= g.year_start && y.year <= g.year_end) }))
    .filter((x) => x.years.length);
  const loose = e.years.filter((y) => !gens.some((g) => y.year >= g.year_start && y.year <= g.year_end));
  const url = (path: string) => `${SITE_URL}${path}`;
  const ld = [
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: url("/") },
        { "@type": "ListItem", position: 2, name: e.make.name, item: url(`/${e.make.slug}`) },
        { "@type": "ListItem", position: 3, name: a.name, item: url(carPath(e)) },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  let n = 0;

  return (
    <main className="wrap">
      {ld.map((s, k) => (
        <script key={k} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s).replace(/</g, "\\u003c") }} />
      ))}
      <div className="veh">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span>/</span><Link href={`/${e.make.slug}`}>{e.make.name}</Link><span>/</span><span>{e.model.name}</span>
        </nav>
        <p className="eyebrow">Common problems by year</p>
        <h1 className="display">{a.name} problems</h1>
        <p className="answer">{a.common}</p>
        <p className="muted" style={{ fontSize: 14 }}>
          Pick your model year below. Years in the same generation share most of their parts, so they share most of their problems too.
        </p>
      </div>

      {a.top.length > 0 && (
        <section className="sec" aria-labelledby="top-h">
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id="top-h">Most reported problems</h2>
            <p>Across every year we cover.</p>
          </header>
          <div className="body">
            <ul className="grid-links">
              {a.top.map((t) => (
                <li key={t.title}>
                  <Link href={carPath(e, [...t.years].sort((x, y) => byYear.get(y)!.reports - byYear.get(x)!.reports)[0])}>
                    <b>{t.title}</b>
                    <span>{reports(t.n)} · {a.span(t.years)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {a.most.length >= 2 && (
        <section className="sec" aria-labelledby="most-h">
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id="most-h">Years with the most complaints</h2>
            <p>{CAVEAT}</p>
          </header>
          <div className="body">
            <ul className="grid-links">
              {a.most.map((y) => (
                <li key={y.year}>
                  <Link href={carPath(e, y.year)}>
                    <b>{vehicleName(e, y.year)}</b>
                    <span>{reports(y.reports)} · {y.issues} known issues</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {[...groups, ...(loose.length ? [{ g: null, years: loose }] : [])].map(({ g, years }, i) => (
        <section className="sec" key={g?.id ?? "other"} aria-labelledby={`gen-${i}`}>
          <header>
            <span className="num">#{++n}</span>
            <h2 className="display" id={`gen-${i}`}>{g ? g.name : "Other years"}</h2>
            {g && <p className="mono">{g.year_start}–{g.year_end}</p>}
          </header>
          <div className="body">
            <ul className="grid-links">
              {years.map((y) => {
                const c = byYear.get(y.year)!;
                return (
                  <li key={y.year}>
                    <Link href={carPath(e, y.year)}>
                      <b>{vehicleName(e, y.year)}</b>
                      <span>{c.issues} known issues{c.recalls ? ` · ${c.recalls} recall${c.recalls > 1 ? "s" : ""}` : ""}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ))}

      <section className="sec" aria-labelledby="faq-h">
        <header><span className="num">#{++n}</span><h2 className="display" id="faq-h">Questions</h2></header>
        <div className="body faq">
          {a.faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
        </div>
      </section>
    </main>
  );
}
