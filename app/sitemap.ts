// /sitemap.xml, built from the library. Lists only pages we want found: a year page with fewer
// than MIN_ISSUES_TO_INDEX problems is noindex, so it stays out of here too.
// Each date is the latest change on that page, never "today", so search engines can trust it.

import type { MetadataRoute } from "next";
import { carPath, getCatalog, MIN_ISSUES_TO_INDEX } from "@/lib/library";
import { SITE_URL } from "@/lib/site";

export const revalidate = 86400;

const latest = (dates: string[]) => dates.reduce((a, b) => (b > a ? b : a), dates[0]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getCatalog();
  const url = (path: string) => `${SITE_URL}${path}`;
  const out: MetadataRoute.Sitemap = [];
  const everything: string[] = [];
  const byMake = new Map<string, string[]>();

  for (const e of catalog) {
    const years = e.years.filter((y) => y.issues >= MIN_ISSUES_TO_INDEX);
    if (!years.length) continue;
    const modelDate = latest(years.map((y) => y.updated));
    out.push({ url: url(carPath(e)), lastModified: modelDate });
    for (const y of years) out.push({ url: url(carPath(e, y.year)), lastModified: y.updated });
    byMake.set(e.make.slug, [...(byMake.get(e.make.slug) ?? []), modelDate]);
    everything.push(modelDate);
  }
  for (const [make, dates] of byMake) out.push({ url: url(`/${make}`), lastModified: latest(dates) });

  return [
    { url: url("/"), lastModified: everything.length ? latest(everything) : undefined },
    { url: url("/how-it-works") },
    { url: url("/terms") },
    ...out,
  ];
}
