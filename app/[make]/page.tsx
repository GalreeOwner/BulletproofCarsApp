import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { carPath, getCatalog } from "@/lib/library";

export const revalidate = 86400;

type Params = { params: Promise<{ make: string }> };

async function load(slug: string) {
  const catalog = await getCatalog();
  const models = catalog.filter((e) => e.make.slug === slug);
  return models.length ? { make: models[0].make, models } : null;
}

export async function generateStaticParams() {
  const catalog = await getCatalog();
  return [...new Set(catalog.map((e) => e.make.slug))].map((make) => ({ make }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = await load((await params).make);
  if (!d) return {};
  return {
    title: `${d.make.name} Common Problems by Model and Year`,
    description: `Known problems, recalls and parts to replace for ${d.models.length} ${d.make.name} models, from owner complaints filed with NHTSA.`,
    alternates: { canonical: `/${d.make.slug}` },
  };
}

export default async function MakePage({ params }: Params) {
  const d = await load((await params).make);
  if (!d) notFound();
  return (
    <main className="wrap">
      <div className="veh">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>{d.make.name}</span></nav>
        <h1 className="display">{d.make.name}</h1>
        <p className="answer muted">Pick a model to see its known problems and recalls by model year.</p>
      </div>
      <section className="sec" aria-labelledby="models-h">
        <header><h2 className="display" id="models-h">Models</h2></header>
        <div className="body">
          <ul className="grid-links">
            {d.models.map((e) => (
              <li key={e.model.id}>
                <Link href={carPath(e)}>
                  <b>{e.make.name} {e.model.name}</b>
                  <span>{e.years[0].year}–{e.years[e.years.length - 1].year} · {e.years.length} model years</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
