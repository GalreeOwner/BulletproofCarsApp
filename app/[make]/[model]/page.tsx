import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { carPath, findModel, getCatalog, getGenerations, vehicleName } from "@/lib/library";

export const revalidate = 86400;

type Params = { params: Promise<{ make: string; model: string }> };

export async function generateStaticParams() {
  const catalog = await getCatalog();
  return catalog.map((e) => ({ make: e.make.slug, model: e.model.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const e = await findModel(p.make, p.model);
  if (!e) return {};
  const first = e.years[0].year, last = e.years[e.years.length - 1].year;
  return {
    title: `${vehicleName(e)} Common Problems by Year (${first}–${last})`,
    description: `Known problems, recalls and parts to replace for every ${vehicleName(e)} from ${first} to ${last}, from owner complaints filed with NHTSA.`,
    alternates: { canonical: carPath(e) },
  };
}

export default async function ModelPage({ params }: Params) {
  const p = await params;
  const e = await findModel(p.make, p.model);
  if (!e) notFound();
  const gens = await getGenerations(e.model.id);
  const byYear = new Map(e.years.map((y) => [y.year, y]));
  const groups = gens
    .map((g) => ({ g, years: e.years.filter((y) => y.year >= g.year_start && y.year <= g.year_end) }))
    .filter((x) => x.years.length);
  const loose = e.years.filter((y) => !gens.some((g) => y.year >= g.year_start && y.year <= g.year_end));

  return (
    <main className="wrap">
      <div className="veh">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span>/</span><Link href={`/${e.make.slug}`}>{e.make.name}</Link><span>/</span><span>{e.model.name}</span>
        </nav>
        <h1 className="display">{vehicleName(e)}</h1>
        <p className="answer">Pick your model year. Years in the same generation share most of their parts, so they share most of their problems too.</p>
      </div>
      {[...groups, ...(loose.length ? [{ g: null, years: loose }] : [])].map(({ g, years }, i) => (
        <section className="sec" key={g?.id ?? "other"} aria-labelledby={`gen-${i}`}>
          <header>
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
    </main>
  );
}
