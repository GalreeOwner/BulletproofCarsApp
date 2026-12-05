import Link from "next/link";
import CarPicker, { type PickerCar } from "./CarPicker";
import { carPath, getCatalog } from "@/lib/library";

export const revalidate = 86400; // rebuilt daily, so new cars from the library builder show up on their own

export default async function HomePage() {
  const catalog = await getCatalog();
  const cars: PickerCar[] = catalog.map((e) => ({
    make: e.make.name, makeSlug: e.make.slug, model: e.model.name, modelSlug: e.model.slug, years: e.years.map((y) => y.year),
  }));
  const makes = [...new Map(catalog.map((e) => [e.make.slug, e.make])).values()];

  return (
    <main className="wrap">
      <div className="hero">
        <p className="eyebrow">Known problems · parts to replace</p>
        <h1 className="display">Know what breaks <em>before</em> it does.</h1>
        <p className="lede">
          <strong>Pick your car and see the parts most likely to fail on it,</strong> ranked by how soon to deal with them.
          Built from owner complaints, recalls and service bulletins filed with NHTSA, the US vehicle safety agency.
        </p>
        <div style={{ maxWidth: 560 }}><CarPicker cars={cars} /></div>
      </div>

      <section className="sec" id="cars" aria-labelledby="cars-h">
        <header>
          <span className="num">#1</span>
          <h2 className="display" id="cars-h">Cars we cover</h2>
          <p>{catalog.length} models so far.</p>
        </header>
        <div className="body">
          {makes.map((mk) => (
            <div key={mk.slug} style={{ display: "grid", gap: 10 }}>
              <h3 className="eyebrow"><Link href={`/${mk.slug}`} style={{ color: "inherit", textDecoration: "none" }}>{mk.name}</Link></h3>
              <ul className="grid-links">
                {catalog.filter((e) => e.make.slug === mk.slug).map((e) => (
                  <li key={e.model.id}>
                    <Link href={carPath(e)}>
                      <b>{e.make.name} {e.model.name}</b>
                      <span>{e.years[0].year}–{e.years[e.years.length - 1].year}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="sec" aria-labelledby="how-h">
        <header>
          <span className="num">#2</span>
          <h2 className="display" id="how-h">How it works</h2>
        </header>
        <div className="body prose">
          <p>Every year, car owners report problems to NHTSA. We read those reports for each car and model year and group them by the part that fails, alongside the recalls and service bulletins the carmaker issued.</p>
          <p>Each problem gets one of three labels:</p>
          <ul style={{ listStyle: "none", padding: 0, gap: 12 }}>
            <li><span className="badge u1">Replace now</span> <span className="muted">Owners report this failure causing crashes or fires.</span></li>
            <li><span className="badge u2">Plan for it</span> <span className="muted">It can leave you stranded, it is one of the most reported problems, or the carmaker issued a service bulletin about it.</span></li>
            <li><span className="badge u3">Watch it</span> <span className="muted">A known weak spot, usually a nuisance rather than a breakdown.</span></li>
          </ul>
          <p>Recalls sit in their own box on each page. The fix is free at the dealer, and you can check whether your car still needs it with your VIN.</p>
        </div>
      </section>
    </main>
  );
}
